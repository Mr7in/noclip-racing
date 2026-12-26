import { pitAt } from './pits.js';
import * as THREE from 'three';
import { nextIdle } from './idle.js';
import { stagger } from './reveal.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildStill, carLod } from './car.js';
import { buildFlags, tickFlags, TEAMS, teamStrip, teamSide } from './flags.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { whenLogos } from './team-logos.js';
import { Batch, item, fall } from './knock.js';
import { rubberStrip } from './racingline.js';
import { Rails } from './guardrail.js';
import { stackPost } from './tyrescatter.js';
import { buildLampFlags } from './flags.js';
import DATA from './raceway-data.json';

// A street circuit dressed as a race track (Martin, 5 Dec 2026): the two Linnaring layouts in Lasnamäe, built out in full.
// What stands where is planned by scripts/tracks/dress.py from the lap line and the map (src/raceway-data.json): kerbs, tyre
// walls, catch fences, boards, braking boards, marshal posts, the start gantry with its line and grid, flags, a grandstand and
// the paddock (team tents with a rally car in each, transporters). Everything stands BESIDE the carriageway and stays up in
// free roam: Laagna tee and Smuuli tee are open streets. Built in pieces of 220 m as the car comes near, hidden far away.
// Solid things join world.treesNear (as the kart track's do). Grandstands, tents, transporters, tyre walls and the gantry stop a
// car; advertising boards, braking boards, marshal huts and flag poles go down flat when hit (src/knock.js).

const CELL = 220, BUILD_R = 430, SHOW_R = 760, SIGN_R = 420; // (SIGN_R: traffic signs are 0.8 m wide, two pixels at 400 m)
// a tyre wall is 0.6 m high, but the car's body spheres sit 0.62 m over the ground (vehicle.js), and collide() skips a post whose
// top is under a sphere's centre: at 0.6 the car passed through the stacks as if they were not there. With a car's height the
// car meets every stack, and any stack a moving car touches is knocked apart and its tyres fly (tyrescatter.js, vehicle.collide)
export const TYRE_H = 1.3;
const hash = ( a, b ) => { const h = Math.sin( a * 12.9898 + b * 78.233 ) * 43758.5453; return h - Math.floor( h ); };
const ONE = new THREE.Vector3( 1, 1, 1 ), UP = new THREE.Vector3( 0, 1, 0 );

function canvasTex( w, h, draw, repeat = false ) {

	const c = document.createElement( 'canvas' ); c.width = w; c.height = h; draw( c.getContext( '2d' ), w, h );
	const t = new THREE.CanvasTexture( c ); if ( repeat ) t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;

}

function paint( g, color ) {

	const c = new THREE.Color( color ), n = g.attributes.position.count, a = new Float32Array( n * 3 );
	for ( let i = 0; i < n; i ++ ) { a[ i * 3 ] = c.r; a[ i * 3 + 1 ] = c.g; a[ i * 3 + 2 ] = c.b; }
	g.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) ); g.deleteAttribute( 'uv' ); return g;

}

function box( w, h, d, x, y, z, color, ry = 0 ) { const g = new THREE.BoxGeometry( w, h, d ).toNonIndexed(); if ( ry ) g.rotateY( ry ); g.translate( x, y, z ); return paint( g, color ); }

// a transporter's layout in its own frame (z along, the nose +z, the middle at 0) for a gap of `gap` m to the next one in the
// row: the trailer's length TL, its rear and front zr / zf, its axles (m from its rear), the tractor's rear axle za. The king pin
// sits 1.2 m behind the trailer's front, the tractor's fifth wheel 0.5 m ahead of its rear axle, its nose 4.85 m ahead of it.
function rig( gap = 40 ) {

	const TL = Math.max( 8, Math.min( 13.6, gap - 1.5 - 4.15 ) ), len = TL + 4.15, zr = - len / 2, zf = zr + TL, k = zf - 1.2;
	const axles = TL > 10.5 ? [ 1.6, 2.91, 4.22 ] : [ 1.5, 2.81 ];
	return { TL, len, zr, zf, za: k - 0.5, axles };

}

// a plain float copy of a loaded geometry (meshopt leaves positions and normals as quantized integers, which a world matrix
// would clip): position, normal and uv only, so every part of one material merges
function floats( g ) {

	const o = new THREE.BufferGeometry();
	for ( const k of [ 'position', 'normal', 'uv' ] ) {

		const a = g.attributes[ k ];
		if ( ! a ) { if ( k === 'uv' ) o.setAttribute( 'uv', new THREE.Float32BufferAttribute( new Float32Array( g.attributes.position.count * 2 ), 2 ) ); continue; }
		const n = a.itemSize, f = new Float32Array( a.count * n );
		for ( let i = 0; i < a.count; i ++ ) for ( let j = 0; j < n; j ++ ) f[ i * n + j ] = a.getComponent( i, j );
		o.setAttribute( k, new THREE.BufferAttribute( f, n ) );

	}

	if ( g.index ) o.setIndex( Array.from( g.index.array ) );
	if ( ! g.attributes.normal ) o.computeVertexNormals();
	return o;

}

// the tractor unit and the axle, loaded once (scripts/models/build-trucks.mjs): { tractor: [ geometry, material ] parts, axle }
let TRUCK = null;
function truckModel() {

	if ( TRUCK ) return TRUCK;
	const L = new GLTFLoader(); L.setMeshoptDecoder( MeshoptDecoder );
	return TRUCK = L.loadAsync( './models/truck_man.glb' ).then( g => {

		const out = {};
		g.scene.updateMatrixWorld( true );
		for ( const n of g.scene.children ) {

			const parts = [];
			n.traverse( o => { if ( ! o.isMesh ) return; const m = o.material; m.metalness = Math.min( m.metalness, m.name === 'Rims' ? 0.5 : 0.1 ); if ( m.name !== 'Glass' ) m.roughness = Math.max( m.roughness, 0.45 ); parts.push( [ floats( o.geometry ).applyMatrix4( o.matrixWorld ), m ] ); } );
			out[ n.name ] = parts;

		}

		return out;

	} ).catch( e => { console.warn( 'truck model', e ); return null; } );

}

function tyreStack( n ) {

	const pts = [];
	for ( let k = 0; k < n; k ++ ) { const y = k * 0.2; pts.push( new THREE.Vector2( 0.25, y ), new THREE.Vector2( 0.31, y + 0.035 ), new THREE.Vector2( 0.325, y + 0.1 ), new THREE.Vector2( 0.31, y + 0.165 ), new THREE.Vector2( 0.25, y + 0.2 ) ); }
	pts.push( new THREE.Vector2( 0.13, n * 0.2 ), new THREE.Vector2( 0, n * 0.2 ) );
	return new THREE.LatheGeometry( pts, 9 );

}

const SPONSORS = [ 'TALLINN RACING', 'LINNARING', 'PAEKIVI RACING', 'ACE RIKER', 'LASNAMÄE GP', 'KANALI MOTORSPORT', 'TLN RACING', 'PÕHJATÄHT RALLY' ];
// the rows a board may show: the Lasnamäe names only at the two Linnaring circuits
const ADS = id => id.startsWith( 'linnaring' ) ? SPONSORS.map( ( s, i ) => i ) : [ 0, 2, 3, 5, 6, 7 ];
const SPONSOR_BG = [ '#c8102e', '#111317', '#f26a1b', '#1b3d8f', '#f2c200', '#c8102e', '#111317', '#0b2a6f' ];

// items [ x, z, ... ] standing on a carriageway as the game draws it move to the kerb (roads.toKerb) or are left out
function outOfLanes( roads, list ) {

	if ( ! roads || ! roads.toKerb ) return list;
	const out = [];
	for ( const v of list ) { if ( v[ 3 ] === 1 && v.length === 4 && v[ 2 ] === 0 ) { out.push( v ); continue; } const k = roads.toKerb( v[ 0 ], v[ 1 ] ); if ( k === null ) continue; if ( k ) { v[ 0 ] = + k[ 0 ].toFixed( 2 ); v[ 1 ] = + k[ 1 ].toFixed( 2 ); } out.push( v ); }
	return out;

}

// Traffic sign plates, a row each (materials().tsign). Rows 0..5 and the poles' grey (6) are drawn there; from row 7 on the speed limits (Martin, 26 Dec 2026; drawn after photos of Tallinn's own signs),
// `type` of a tsign row + 1: 6..16 a limit of 10..110, 17 18 19 the zone "ALA" 20 30 40, 20 21 22 its end, 23 a yard (õueala), 24 its end
const TROWS = 26;
function speedPlates( x ) {

	const white = '#f6f6f2', red = '#d8281e', ink = '#16181c', num = ( v, cy, px, col ) => { x.fillStyle = col; x.font = `bold ${ px }px Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.save(); x.translate( 64, cy ); x.scale( v > 99 ? 0.74 : 0.92, 1 ); x.fillText( v, 0, px * 0.05 ); x.restore(); };
	const disc = ( cy, r, col, sx = 1 ) => { x.beginPath(); x.ellipse( 64, cy, r * sx, r, 0, 0, Math.PI * 2 ); x.fillStyle = col; x.fill(); };
	for ( let k = 1; k < 12; k ++ ) { const cy = ( 6 + k ) * 128 + 64; disc( cy, 62, white ); disc( cy, 60, red ); disc( cy, 47, white ); num( k * 10, cy, 60, ink ); }
	for ( let k = 0; k < 6; k ++ ) { // the plate is 0.7 x 1.05 m on a square cell: what is on it is drawn wide

		const y = ( 18 + k ) * 128, end = k > 2, v = 20 + k % 3 * 10; x.fillStyle = '#3a3d42'; x.fillRect( 2, y + 2, 124, 124 ); x.fillStyle = white; x.fillRect( 6, y + 5, 116, 118 );
		const ring = end ? '#5a5d62' : red, cy = y + 78; disc( cy, 38, ring, 1.5 * 0.94 ); disc( cy, end ? 32 : 30, white, 1.5 * 0.94 );
		x.save(); x.beginPath(); x.rect( 6, y + 5, 116, 118 ); x.clip();
		x.save(); x.translate( 64, 0 ); x.scale( 1.4, 1 ); x.translate( - 64, 0 ); num( v, cy, 38, end ? '#5a5d62' : ink ); x.font = 'bold 21px Arial'; x.fillText( 'ALA', 64, y + 22 ); x.restore();
		if ( end ) { x.strokeStyle = '#5a5d62'; x.lineWidth = 3; for ( let q = - 2; q < 3; q ++ ) { x.beginPath(); x.moveTo( 6 + q * 8, y + 123 ); x.lineTo( 122 + q * 8, y + 5 ); x.stroke(); } }
		x.restore();

	}
	for ( let k = 0; k < 2; k ++ ) { // the yard: a car, a house, a grown-up and a child on blue

		const y = ( 24 + k ) * 128; x.fillStyle = white; x.fillRect( 2, y + 2, 124, 124 ); x.fillStyle = '#1f5fbf'; x.fillRect( 6, y + 6, 116, 116 ); x.fillStyle = x.strokeStyle = white; x.lineCap = x.lineJoin = 'round';
		x.beginPath(); x.moveTo( 86, y + 62 ); x.lineTo( 86, y + 36 ); x.lineTo( 100, y + 20 ); x.lineTo( 114, y + 36 ); x.lineTo( 114, y + 62 ); x.closePath(); x.fill(); x.fillStyle = '#1f5fbf'; x.fillRect( 96, y + 42, 8, 20 ); x.fillStyle = white; // house
		x.fillRect( 44, y + 32, 34, 12 ); x.beginPath(); x.moveTo( 49, y + 32 ); x.lineTo( 53, y + 21 ); x.lineTo( 69, y + 21 ); x.lineTo( 73, y + 32 ); x.fill(); x.fillRect( 46, y + 43, 7, 6 ); x.fillRect( 69, y + 43, 7, 6 ); // car
		const man = ( cx, cy, h ) => { x.beginPath(); x.arc( cx, cy, h * 0.12, 0, 7 ); x.fill(); x.lineWidth = h * 0.13; x.beginPath(); x.moveTo( cx, cy + h * 0.2 ); x.lineTo( cx, cy + h * 0.5 ); x.lineTo( cx - h * 0.18, cy + h * 0.88 ); x.moveTo( cx, cy + h * 0.5 ); x.lineTo( cx + h * 0.2, cy + h * 0.86 ); x.stroke(); x.lineWidth = h * 0.09; x.beginPath(); x.moveTo( cx - h * 0.24, cy + h * 0.42 ); x.lineTo( cx, cy + h * 0.2 ); x.lineTo( cx + h * 0.24, cy + h * 0.38 ); x.stroke(); };
		man( 27, y + 40, 66 ); man( 72, y + 70, 42 ); x.beginPath(); x.arc( 94, y + 108, 6, 0, 7 ); x.fill();
		if ( k ) { x.strokeStyle = red; x.lineWidth = 12; x.beginPath(); x.moveTo( 14, y + 114 ); x.lineTo( 114, y + 14 ); x.stroke(); }

	}

}

// the kinds of `mob`: the achievements' counters (achievements.js), and the parcel firms' colours [ body, doors ]
const MOB = [ 'hydrant', 'locker', 'recyc', 'rack', 'postbox', '', 'cabinet', 'planter', 'picnic', 'railing' ];
const LOCKER = [ [ 0xf06a10, 0xf6f4ee ], [ 0xb8b9ba, 0xa9133a ], [ 0x1f3d8a, 0xe9ecf0 ], [ 0x4d7a2a, 0xeef0ea ], [ 0xe0b31c, 0x35383c ], [ 0xf2c200, 0xc4161c ], [ 0x5a6066, 0xd7dadc ] ];

export class Raceway {

	constructor( world, scene, setEnv, warm ) {

		this.world = world; this.scene = scene; this.setEnv = setEnv; this.warm = warm;
		this.mobR = 420; this.cells = new Map(); this.clusters = []; this.mats = null; this.busy = false;
		this.rails = new Rails(); this.lampFlags = []; this.kerbGrid = new Map(); this.banSigns = []; this.flagLamps = new Set();
		world.railHit = ( c, cp, vel ) => this.rails.hit( c, cp, vel );
		for ( const id in DATA ) this.plan( id, DATA[ id ] );
		// crash barriers along the main roads outside town (scripts/street/build-rails.py), fetched on their own
		// and the traffic signs from the map (scripts/street/build-roadsigns.py: give way, stop, roundabout entries)
		// and the street furniture of scripts/street/build-streetkit.py: bollards, parking barriers, island posts, OSM's guard
		// rails, flags on the street lamps
		for ( const f of [ './roadrails.json', './roadsigns.json', './streetkit.json' ] ) fetch( f ).then( r => r.ok ? r.json() : null ).then( d => { if ( ! d ) return;
			const T = d.tanavad; if ( T && T.mob ) { d.mobel = { name: 'MÖÖBEL', style: 'street', mob: T.mob }; delete T.mob; } // pieces of their own: drawn near the car only (`mobR`, by tier: main.js)
			for ( const id in d ) this.plan( id, d[ id ] );

		} ).catch( () => {} );
		this.hook();

	}

	banNear( x, z ) { return this.banSigns.some( s => Math.abs( s[ 0 ] - x ) < 22 && Math.abs( s[ 1 ] - z ) < 22 ); } // a no entry sign one can see here (one that found no room off the lanes is not built, and then nothing is forbidden)

	// every item goes to the 220 m piece it stands in
	plan( id, R ) {

		const by = new Map();
		const C = ( x, z ) => { const k = Math.floor( x / CELL ) + '_' + Math.floor( z / CELL ); let c = by.get( k ); if ( ! c ) { by.set( k, c = { id, R, x: ( Math.floor( x / CELL ) + 0.5 ) * CELL, z: ( Math.floor( z / CELL ) + 0.5 ) * CELL, state: 0, group: null, at: [ x, z ], it: {} } ); this.clusters.push( c ); } return c; };
		const put = ( key, x, z, v ) => { const c = C( x, z ); ( c.it[ key ] || ( c.it[ key ] = [] ) ).push( v ); };
		for ( const k of R.kerbs || [] ) put( 'kerbs', k.p[ 0 ], k.p[ 1 ], k );
		for ( const key of [ 'tyres', 'fences', 'rails', 'tape' ] ) for ( const l of R[ key ] || [] ) {

			const mid = l.length >> 2 << 1;
			if ( key === 'rails' && this.noRail && this.noRail( l[ mid ], l[ mid + 1 ] ) ) continue; // OSM has a kart track's rows of tyres as guard rails

			// long runs (a forest stage's tape) are cut into the pieces they pass through, sharing the cut point
			let cur = null, run = null;
			for ( let i = 0; i < l.length; i += 2 ) {

				const c = C( l[ i ], l[ i + 1 ] );
				if ( c !== cur ) { if ( run ) run.push( l[ i ], l[ i + 1 ] ); run = [ l[ i ], l[ i + 1 ] ]; ( c.it[ key ] || ( c.it[ key ] = [] ) ).push( run ); cur = c; } else run.push( l[ i ], l[ i + 1 ] );

			}

		}

		for ( const v of R.chev || [] ) put( 'chev', v[ 0 ], v[ 1 ], v );
		for ( const v of R.marks || [] ) put( 'marks', v[ 0 ], v[ 1 ], v ); // single tyre stacks marking things: [ x, z, colour 0..3 ]
		for ( const key of [ 'tsign', 'bol', 'lgate', 'isl', 'lflag', 'mob' ] ) for ( const v of R[ key ] || [] ) put( key, v[ 0 ], v[ 1 ], v );
		// a transporter's room: the gap along its heading to the next one in the row (the rig's length is cut to it, src below)
		for ( const v of R.lorries || [] ) {

			let gap = 40;
			for ( const o of R.lorries ) if ( o !== v ) { const dx = o[ 0 ] - v[ 0 ], dz = o[ 1 ] - v[ 1 ], al = dx * Math.sin( v[ 2 ] ) + dz * Math.cos( v[ 2 ] ), ac = dx * Math.cos( v[ 2 ] ) - dz * Math.sin( v[ 2 ] ); if ( Math.abs( ac ) < 3.5 ) gap = Math.min( gap, Math.abs( al ) ); }
			v[ 4 ] = gap;

		}

		for ( const key of [ 'boards', 'brake', 'posts', 'flags', 'grid', 'tents', 'cars', 'lorries', 'stands' ] ) for ( const v of R[ key ] || [] ) put( key, v[ 0 ], v[ 1 ], v );
		for ( const p of R.pads || [] ) put( 'pads', p[ 0 ][ 0 ], p[ 0 ][ 1 ], p );
		if ( R.gantry ) put( 'gantry', R.gantry[ 0 ], R.gantry[ 1 ], R.gantry ); if ( R.line ) put( 'line', R.line[ 0 ], R.line[ 1 ], R.line );
		// the rubber on the racing line, cut where it passes from one piece to the next (the pieces share that point)
		const L = R.rubber || []; let run = null, cur = null;
		for ( let i = 0; i < L.length; i += 4 ) {

			const p = [ L[ i ], L[ i + 1 ], L[ i + 2 ], L[ i + 3 ] ], c = C( p[ 0 ], p[ 1 ] );
			if ( c !== cur ) { if ( run ) run.push( p ); run = [ p ]; ( c.it.rubber || ( c.it.rubber = [] ) ).push( run ); cur = c; } else run.push( p );

		}

	}

	hook() {

		const W = this.world, me = this, treesNear = W.treesNear.bind( W ), ground = W.ground.bind( W );
		// kerbs stand proud of the asphalt: the wheels ride up on them (only where the kerb lies near the surface found,
		// so a deck over or a street under a kerb is never lifted to it)
		W.ground = ( x, z, yRef ) => {

			const g = ground( x, z, yRef );
			if ( me.noKerb || ! me.kerbGrid.size ) return g;
			const k = me.kerbY( x, z );
			return k > g && k - g < 0.3 ? k : g;

		};
		W.treesNear = ( x, z, r, out = [] ) => {

			treesNear( x, z, r, out );
			const a = Math.floor( ( x - r ) / 16 ), b = Math.floor( ( x + r ) / 16 ), c = Math.floor( ( z - r ) / 16 ), d = Math.floor( ( z + r ) / 16 );
			for ( let i = a; i <= b; i ++ ) for ( let j = c; j <= d; j ++ ) { const cell = me.cells.get( i + ',' + j ); if ( cell ) for ( const p of cell ) if ( ! ( p.item && p.item.fallen ) && Math.abs( p.x - x ) < r && Math.abs( p.z - z ) < r ) out.push( p ); }
			return out;

		};

	}

	// a kerb block in the ground grid (2 m cells): its two ends ( x, z, normal ) and the four profile heights at each
	kerbBlock( p, i, ha, hb ) {

		const b = { ax: p[ i ], az: p[ i + 1 ], bx: p[ i + 5 ], bz: p[ i + 6 ], nx: ( p[ i + 3 ] + p[ i + 8 ] ) / 2, nz: ( p[ i + 4 ] + p[ i + 9 ] ) / 2, ha, hb };
		const x0 = Math.min( b.ax, b.bx ) - 1, x1 = Math.max( b.ax, b.bx ) + 1, z0 = Math.min( b.az, b.bz ) - 1, z1 = Math.max( b.az, b.bz ) + 1;
		for ( let i = Math.floor( x0 / 2 ); i <= Math.floor( x1 / 2 ); i ++ ) for ( let j = Math.floor( z0 / 2 ); j <= Math.floor( z1 / 2 ); j ++ ) {

			const k = i * 65536 + j; let c = this.kerbGrid.get( k ); if ( ! c ) this.kerbGrid.set( k, c = [] ); c.push( b );

		}

	}

	// the kerb's height at ( x, z ), or -Infinity off every kerb
	kerbY( x, z ) {

		const c = this.kerbGrid.get( Math.floor( x / 2 ) * 65536 + Math.floor( z / 2 ) );
		if ( ! c ) return - Infinity;
		let best = - Infinity;
		for ( const b of c ) {

			const dx = b.bx - b.ax, dz = b.bz - b.az, l2 = dx * dx + dz * dz || 1, t = ( ( x - b.ax ) * dx + ( z - b.az ) * dz ) / l2;
			if ( t < - 0.2 || t > 1.2 ) continue; // on a bend the blocks fan out: their outer corners lie past the ends
			const o = ( x - b.ax - dx * t ) * b.nx + ( z - b.az - dz * t ) * b.nz;
			if ( o < - 0.42 || o > 0.72 ) continue;
			const h = H => o < - 0.2 ? H[ 0 ] + ( H[ 1 ] - H[ 0 ] ) * ( o + 0.42 ) / 0.22 : H[ 1 ] + ( H[ 2 ] - H[ 1 ] ) * ( o + 0.2 ) / 0.92;
			const tc = t < 0 ? 0 : t > 1 ? 1 : t, y = h( b.ha ) + ( h( b.hb ) - h( b.ha ) ) * tc;
			if ( y > best ) best = y;

		}

		return best;

	}

	cell( p ) { const k = Math.floor( p.x / 16 ) + ',' + Math.floor( p.z / 16 ); let c = this.cells.get( k ); if ( ! c ) this.cells.set( k, c = [] ); c.push( p ); }

	post( x, z, y, h, r ) { const k = Math.floor( x / 16 ) + ',' + Math.floor( z / 16 ); let c = this.cells.get( k ); if ( ! c ) this.cells.set( k, c = [] ); c.push( { type: - 1, solid: true, x, z, y, h, r, fallen: false, fell() {} } ); }

	// a post of something a car knocks flat
	soft( x, z, y, h, r, it ) { const k = Math.floor( x / 16 ) + ',' + Math.floor( z / 16 ); let c = this.cells.get( k ); if ( ! c ) this.cells.set( k, c = [] ); c.push( { type: - 1, solid: false, x, z, y, h, r, fallen: false, item: it, what: it && it.what, fell( dx, dz ) { fall( it, dx, dz ); } } ); }

	// over water a thing stands on the bridge (Kloostrimetsa's tape posts stood in the Pirita river under the bridge)
	ground( x, z ) { const W = this.world, h = W.height( x, z ), dk = W.roads && W.roads.deckOnly ? W.roads.deckOnly( x, z ) : NaN; this.noKerb = true; const y = W.ground( x, z, W.heightRaw( x, z ) < - 0.35 ? h + 20 : dk > h + 1 ? dk + 0.5 : h + 3 ); this.noKerb = false; return y; } // without the kerbs: what everything here is laid on (on a deck where the deck is the only street there)

	update( dt, x, z ) {

		tickFlags( dt ); this.rails.flush();
		// flags whose lamps were not built yet: try again about once a second
		this.flagT = ( this.flagT || 0 ) + dt;
		if ( this.flagT > 1 ) { this.flagT = 0; for ( const c of this.clusters ) if ( c.flagWait && c.group && c.group.visible ) this.lampFlagsTry( c ); }
		// a flag goes down with the lamp it hangs on
		for ( let i = this.lampFlags.length - 1; i >= 0; i -- ) { const f = this.lampFlags[ i ]; if ( f.lamp.fallen ) { fall( f.it, f.dx, f.dz ); this.lampFlags.splice( i, 1 ); } }
		let next = null, nd = BUILD_R;
		for ( const c of this.clusters ) {

			const ex = c.x - x, ez = c.z - z, d = Math.sqrt( ex * ex + ez * ez ); // (Math.hypot makes garbage: 1.8 MB a second here)
			if ( c.group ) c.group.visible = d < ( c.id === 'liiklusmargid' ? SIGN_R : c.id === 'mobel' ? this.mobR : SHOW_R );
			if ( c.state === 0 && d < nd && this.world.roads && this.world.roads.rasterAt( c.at[ 0 ], c.at[ 1 ] ) ) { nd = d; next = c; }

		}

		if ( next && ! this.busy ) { this.busy = true; next.state = 1; this.build( next ).catch( e => console.warn( 'raceway', e ) ).then( () => { this.busy = false; } ); }

	}

	materials() {

		if ( this.mats ) return this.mats;
		const R = SPONSORS.length;
		return this.mats = {
			vc: new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.85, metalness: 0.05 } ),
			flat: new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 6 } ),
			tyre: new THREE.MeshStandardMaterial( { color: 0xffffff, roughness: 0.95, metalness: 0 } ),
			boards: new THREE.MeshLambertMaterial( { map: canvasTex( 1024, 128 * R, ( x, w ) => SPONSORS.forEach( ( s, i ) => {

				x.fillStyle = SPONSOR_BG[ i ]; x.fillRect( 0, i * 128, w, 128 );
				const dark = SPONSOR_BG[ i ] === '#f2c200'; x.fillStyle = dark ? '#16181c' : '#f6f6f2'; x.fillRect( 0, i * 128 + 8, w, 6 ); x.fillRect( 0, i * 128 + 114, w, 6 );
				x.font = 'bold 74px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( s, w / 2, i * 128 + 66, w - 60 );

			} ) ) } ),
			brake: new THREE.MeshLambertMaterial( { map: canvasTex( 256, 384, ( x, w ) => [ 150, 100, 50 ].forEach( ( s, i ) => {

				x.fillStyle = '#f6f6f2'; x.fillRect( 0, i * 128, w, 128 ); x.strokeStyle = '#16181c'; x.lineWidth = 8; x.strokeRect( 6, i * 128 + 6, w - 12, 116 );
				x.fillStyle = '#16181c'; x.font = 'bold 92px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( s, w / 2, i * 128 + 68 );

			} ) ), side: THREE.DoubleSide } ),
			// catch fence: wire mesh, see-through
			fence: new THREE.MeshLambertMaterial( { map: canvasTex( 64, 64, ( x, s ) => { x.clearRect( 0, 0, s, s ); x.strokeStyle = 'rgba(190,195,200,0.95)'; x.lineWidth = 2.2; for ( let i = - s; i < s * 2; i += 16 ) { x.beginPath(); x.moveTo( i, 0 ); x.lineTo( i + s, s ); x.stroke(); x.beginPath(); x.moveTo( i + s, 0 ); x.lineTo( i, s ); x.stroke(); } }, true ), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide } ),
			// the semi-trailers' sides, 1280 x 256 a team (teamSide)
			sides: new THREE.MeshLambertMaterial( { map: ( () => {

				const draw = ( x, w ) => TEAMS.forEach( ( t, i ) => teamSide( x, t, w, i * 256, 256 ) ), tex = canvasTex( 1280, 256 * TEAMS.length, draw );
				tex.anisotropy = 8;
				whenLogos( () => { draw( tex.image.getContext( '2d' ), 1280 ); tex.needsUpdate = true; } );
				return tex;

			} )(), polygonOffset: true, polygonOffsetFactor: - 1, polygonOffsetUnits: - 2 } ),
			teams: new THREE.MeshLambertMaterial( { map: ( () => {

				const strips = ( x, w ) => TEAMS.forEach( ( t, i ) => teamStrip( x, t, w, i * 64, 64 ) ), tex = canvasTex( 1024, 64 * TEAMS.length, strips );
				whenLogos( () => { strips( tex.image.getContext( '2d' ), 1024 ); tex.needsUpdate = true; } ); // the real teams' logos
				return tex;

			} )(), side: THREE.DoubleSide } ),
			// curve chevron: white arrows on red, one board per row (0: pointing left, 1: right)
			chev: new THREE.MeshLambertMaterial( { map: canvasTex( 256, 256, ( x, w ) => [ - 1, 1 ].forEach( ( d, r ) => {

				x.fillStyle = '#c8102e'; x.fillRect( 0, r * 128, w, 128 ); x.fillStyle = '#f6f6f2'; x.fillRect( 0, r * 128, w, 6 ); x.fillRect( 0, r * 128 + 122, w, 6 );
				for ( const cx of [ 64, 128, 192 ] ) { x.beginPath(); x.moveTo( cx + d * 26, r * 128 + 64 ); x.lineTo( cx - d * 18, r * 128 + 20 ); x.lineTo( cx - d * 34, r * 128 + 20 ); x.lineTo( cx + d * 10, r * 128 + 64 ); x.lineTo( cx - d * 34, r * 128 + 108 ); x.lineTo( cx - d * 18, r * 128 + 108 ); x.closePath(); x.fill(); }

			} ) ), side: THREE.DoubleSide } ),
			// traffic sign plates, a row each: give way (red rimmed triangle, point down), STOP (red octagon), roundabout (blue disc),
			// no entry (red disc, white bar), no vehicles (white disc, red rim), one-way street (blue square, white arrow up) (26 Dec 2026, scripts/street/build-bans.py)
			tsign: new THREE.MeshLambertMaterial( { map: canvasTex( 128, 128 * TROWS, ( x ) => {

				x.clearRect( 0, 0, 128, 128 * TROWS ); speedPlates( x ); x.fillStyle = '#9a9da2'; x.fillRect( 0, 770, 128, 126 ); // (the last row is the poles' grey)
				const disc = ( cy, r, col ) => { x.beginPath(); x.arc( 64, cy, r, 0, Math.PI * 2 ); x.fillStyle = col; x.fill(); };
				disc( 448, 61, '#f6f6f2' ); disc( 448, 58, '#d8281e' ); x.fillStyle = '#f6f6f2'; x.fillRect( 20, 436, 88, 24 );
				disc( 576, 61, '#d8281e' ); disc( 576, 44, '#f6f6f2' );
				x.fillStyle = '#f6f6f2'; x.fillRect( 3, 643, 122, 122 ); x.fillStyle = '#1f5fbf'; x.fillRect( 7, 647, 114, 114 ); x.fillStyle = '#f6f6f2'; x.fillRect( 53, 690, 22, 60 ); x.beginPath(); x.moveTo( 64, 655 ); x.lineTo( 98, 698 ); x.lineTo( 30, 698 ); x.closePath(); x.fill();
				x.beginPath(); x.moveTo( 6, 10 ); x.lineTo( 122, 10 ); x.lineTo( 64, 118 ); x.closePath(); x.fillStyle = '#d8281e'; x.fill();
				x.beginPath(); x.moveTo( 26, 22 ); x.lineTo( 102, 22 ); x.lineTo( 64, 94 ); x.closePath(); x.fillStyle = '#f6f6f2'; x.fill();
				x.beginPath(); for ( let k = 0; k < 8; k ++ ) { const a = Math.PI / 8 + k * Math.PI / 4; x.lineTo( 64 + Math.cos( a ) * 60, 192 + Math.sin( a ) * 60 ); } x.closePath(); x.fillStyle = '#f6f6f2'; x.fill();
				x.beginPath(); for ( let k = 0; k < 8; k ++ ) { const a = Math.PI / 8 + k * Math.PI / 4; x.lineTo( 64 + Math.cos( a ) * 55, 192 + Math.sin( a ) * 55 ); } x.closePath(); x.fillStyle = '#d8281e'; x.fill();
				x.fillStyle = '#f6f6f2'; x.font = 'bold 34px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( 'STOP', 64, 194 );
				x.beginPath(); x.arc( 64, 320, 60, 0, Math.PI * 2 ); x.fillStyle = '#f6f6f2'; x.fill(); x.beginPath(); x.arc( 64, 320, 56, 0, Math.PI * 2 ); x.fillStyle = '#1f5fbf'; x.fill();
				x.strokeStyle = '#f6f6f2'; x.lineWidth = 9; x.fillStyle = '#f6f6f2';
				for ( let k = 0; k < 3; k ++ ) { const a0 = k * 2.094 - 1.9, a1 = a0 + 1.35; x.beginPath(); x.arc( 64, 320, 30, a0, a1 ); x.stroke(); const ex = 64 + Math.cos( a1 ) * 30, ey = 320 + Math.sin( a1 ) * 30, tx = - Math.sin( a1 ), ty = Math.cos( a1 ); x.beginPath(); x.moveTo( ex + tx * 12, ey + ty * 12 ); x.lineTo( ex - ty * 10 - tx * 4, ey + tx * 10 - ty * 4 ); x.lineTo( ex + ty * 10 - tx * 4, ey - tx * 10 - ty * 4 ); x.closePath(); x.fill(); }

			} ), alphaTest: 0.5, side: THREE.DoubleSide } ),
			rail: new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.42, metalness: 0.55, side: THREE.DoubleSide } ),
			// island post sign 413 (keep right: white arrow down to the right on blue) and the parking barrier's arm stripes
			isl: new THREE.MeshLambertMaterial( { map: canvasTex( 128, 128, ( x ) => {

				x.clearRect( 0, 0, 128, 128 );
				x.beginPath(); x.arc( 64, 64, 61, 0, Math.PI * 2 ); x.fillStyle = '#f6f6f2'; x.fill(); x.beginPath(); x.arc( 64, 64, 57, 0, Math.PI * 2 ); x.fillStyle = '#1f5fbf'; x.fill();
				x.save(); x.translate( 64, 64 ); x.rotate( - Math.PI / 4 ); x.fillStyle = '#f6f6f2';
				x.fillRect( - 9, - 34, 18, 46 ); x.beginPath(); x.moveTo( - 26, 10 ); x.lineTo( 26, 10 ); x.lineTo( 0, 40 ); x.closePath(); x.fill(); x.restore();

			} ), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide } ),
			pad: new THREE.MeshLambertMaterial( { map: canvasTex( 256, 256, ( x, s ) => { x.fillStyle = '#8f8a7d'; x.fillRect( 0, 0, s, s ); for ( let i = 0; i < 9000; i ++ ) { const v = ( Math.random() - 0.5 ) * 70; x.fillStyle = v > 0 ? `rgba(255,255,255,${ v / 255 })` : `rgba(0,0,0,${ - v / 255 })`; const r = Math.random() * 2.4 + 0.6; x.fillRect( Math.random() * s, Math.random() * s, r, r ); } }, true ), polygonOffset: true, polygonOffsetFactor: - 1, polygonOffsetUnits: - 4 } ),
		};

	}

	mesh( c, geo, mat, cast = true, order = 0 ) { const m = new THREE.Mesh( geo, mat ); m.castShadow = cast; m.receiveShadow = true; m.userData.sh = 1; if ( order ) m.renderOrder = order; c.group.add( m ); return m; }

	async build( c ) {

		const M = this.materials(), I = c.it, solid = [], flat = [], soft = new Batch();
		c.group = new THREE.Group(); c.group.visible = false;
		const idle = nextIdle; // each step after a drawn frame (idle.js), never inside one
		const local = ( parts, x, y, z, yaw ) => mergeGeometries( parts ).rotateY( yaw ).translate( x, y, z );
		const quad = ( P, col ) => { const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P.flat(), 3 ) ); g.setIndex( [ 0, 1, 2, 0, 2, 3 ] ); const n = g.toNonIndexed(); n.computeVertexNormals(); return paint( n, col ); };

		// ---- kerbs: red and white metre blocks along one eased line a run (dress.py). Heights come from the street as the game
		// lays it (this.ground, the asphalt's top), not from the lap line: the lap's y is the raster under the asphalt, so the
		// kerbs used to lie 6 cm under it and the street showed through them (Martin, 10 Dec 2026). Profile, metres out of the
		// edge / height over the asphalt: a lip just over it, a ramp up to a flat top 8.5 cm proud, a drop into the verge.
		// The same blocks go to the ground hook (kerbY), so a car rides up on them and feels them.
		const KO = [ - 0.42, - 0.2, 0.72, 0.94 ];
		for ( const k of I.kerbs || [] ) {

			const p = k.p, H = [];
			for ( let i = 0; i < p.length; i += 5 ) {

				const x = p[ i ], z = p[ i + 1 ], nx = p[ i + 3 ], nz = p[ i + 4 ], g = o => this.ground( x + nx * o, z + nz * o );
				const b0 = Math.max( g( - 0.42 ), g( - 0.1 ) ), b1 = Math.max( g( 0.2 ), g( 0.5 ), g( 0.72 ) );
				const top = Math.max( b0 + 0.085, b1 + 0.03 );
				H.push( [ b0 + 0.012, b0 + 0.05 + ( top - b0 - 0.085 ) * 0.5, top, Math.min( b0, b1 ) - 0.12 ] );

			}

			for ( let i = 0; i + 5 < p.length; i += 5 ) {

				const j = i / 5, col = j % 2 ? 0xf3f3ef : 0xd8281e;
				const at = ( q, h, o ) => [ p[ q ] + p[ q + 3 ] * o, h, p[ q + 1 ] + p[ q + 4 ] * o ];
				for ( let q = 0; q + 1 < KO.length; q ++ ) flat.push( quad( [ at( i, H[ j ][ q ], KO[ q ] ), at( i, H[ j ][ q + 1 ], KO[ q + 1 ] ), at( i + 5, H[ j + 1 ][ q + 1 ], KO[ q + 1 ] ), at( i + 5, H[ j + 1 ][ q ], KO[ q ] ) ], q === 2 ? ( col === 0xf3f3ef ? 0xbdbdb8 : 0xa01d15 ) : col ) );
				this.kerbBlock( p, i, H[ j ], H[ j + 1 ] );

			}

		}

		// ---- the start: chequered line, grid boxes ----
		for ( const l of I.line || [] ) {

			const [ x, z, y, hd, hw ] = l, fx = Math.cos( hd ), fz = Math.sin( hd ), sx = - fz, sz = fx, S = 0.4;
			for ( let r = 0; r < 2; r ++ ) for ( let q = 0; q < Math.floor( hw * 2 / S ); q ++ ) {

				const a = - hw + q * S, b = a + S, u0 = ( r - 1 ) * S, u1 = r * S, P = ( o, u ) => [ x + sx * o + fx * u, y + 0.018, z + sz * o + fz * u ];
				flat.push( quad( [ P( a, u0 ), P( b, u0 ), P( b, u1 ), P( a, u1 ) ], ( q + r ) % 2 ? 0xf3f3ef : 0x16181c ) );

			}

		}

		for ( const s of I.grid || [] ) {

			const [ x, z, y, hd ] = s, fx = Math.cos( hd ), fz = Math.sin( hd ), sx = - fz, sz = fx, P = ( o, u ) => [ x + sx * o + fx * u, y + 0.016, z + sz * o + fz * u ];
			flat.push( quad( [ P( - 1.2, - 0.14 ), P( 1.2, - 0.14 ), P( 1.2, 0 ), P( - 1.2, 0 ) ], 0xf3f3ef ) );
			for ( const e of [ - 1.2, 1.06 ] ) flat.push( quad( [ P( e, - 1.4 ), P( e + 0.14, - 1.4 ), P( e + 0.14, - 0.14 ), P( e, - 0.14 ) ], 0xf3f3ef ) );

		}

		if ( flat.length ) this.mesh( c, mergeGeometries( flat ), M.flat, false, 3 ).frustumCulled = false;
		for ( const run of I.rubber || [] ) { const m = rubberStrip( run, 3.4, 0.014 ); if ( m ) c.group.add( m ); }
		await idle();

		// ---- tyre walls: three tyres high, black with white and red runs ----
		const spots = [];
		const TC = [ 0x1b1b1c, 0xe9e9e4, 0x1b1b1c, 0xc3231c ];
		for ( const [ x, z, k ] of I.marks || [] ) spots.push( [ x, z, TC[ k & 3 ] ] );
		for ( const l of I.tyres || [] ) { let n = 0; for ( let i = 0; i + 3 < l.length; i += 2 ) { const ax = l[ i ], az = l[ i + 1 ], bx = l[ i + 2 ], bz = l[ i + 3 ], d = Math.hypot( bx - ax, bz - az ), m = Math.max( 1, Math.round( d / 0.68 ) ); for ( let q = 0; q < m; q ++, n ++ ) spots.push( [ ax + ( bx - ax ) * q / m, az + ( bz - az ) * q / m, [ 0x1b1b1c, 0xe9e9e4, 0x1b1b1c, 0xc3231c ][ Math.floor( n / 4 ) % 4 ] ] ); } }
		if ( spots.length ) {

			const mesh = new THREE.InstancedMesh( tyreStack( 3 ), M.tyre, spots.length ), m = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
			mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.sh = 1;
			spots.forEach( ( s, i ) => { const y = this.ground( s[ 0 ], s[ 1 ] ); m.compose( new THREE.Vector3( s[ 0 ], y, s[ 1 ] ), q.setFromAxisAngle( UP, hash( s[ 0 ], s[ 1 ] ) * 6.28 ), ONE ); mesh.setMatrixAt( i, m ); mesh.setColorAt( i, col.setHex( s[ 2 ] ) ); this.cell( stackPost( mesh, i, s[ 0 ], y, s[ 1 ], 3, s[ 2 ], TYRE_H, 0.34 ) ); } );
			c.group.add( mesh );

		}

		// ---- catch fences: posts 2.5 m apart, wire mesh between ----
		const wire = [];
		for ( const l of I.fences || [] ) for ( let i = 0; i + 3 < l.length; i += 2 ) {

			const ax = l[ i ], az = l[ i + 1 ], bx = l[ i + 2 ], bz = l[ i + 3 ], ya = this.ground( ax, az ), yb = this.ground( bx, bz ), d = Math.hypot( bx - ax, bz - az );
			solid.push( box( 0.07, 2.6, 0.07, ax, ya + 1.3, az, 0x8d9197 ) ); if ( i + 4 >= l.length ) solid.push( box( 0.07, 2.6, 0.07, bx, yb + 1.3, bz, 0x8d9197 ) );
			const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( [ ax, ya + 0.1, az, bx, yb + 0.1, bz, bx, yb + 2.55, bz, ax, ya + 2.55, az ], 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( [ 0, 0, d / 0.5, 0, d / 0.5, 5, 0, 5 ], 2 ) ); g.setIndex( [ 0, 1, 2, 0, 2, 3 ] ); g.computeVertexNormals(); wire.push( g );
			this.post( ax, az, ya, 2.6, 0.12 ); this.post( ( ax + bx ) / 2, ( az + bz ) / 2, ya, 2.6, 0.12 );

		}

		if ( wire.length ) this.mesh( c, mergeGeometries( wire ), M.fence, false );
		await idle();

		// ---- forest stage: crash barrier, tape on posts, curve chevrons, pads round the trees by the road ----
		// galvanised W-beam on posts every 2 m that dents where a car hits it and takes the speed off (src/guardrail.js)
		if ( I.rails && I.rails.length && ( c.id === 'tanavad' || c.id === 'maanteed' ) && ! self.__noRailCut ) I.rails = this.railLevels( I.rails );
		if ( I.rails && I.rails.length ) { const m = this.rails.build( I.rails, ( x, z ) => this.ground( x, z ), M.rail ); if ( m ) c.group.add( m ); }

		// red and white plastic tape between thin posts: each post is knocked flat on its own and takes the tape after it down
		for ( const l of I.tape || [] ) {

			let k = 0;
			for ( let i = 0; i + 3 < l.length; i += 2, k ++ ) {

				const ax = l[ i ], az = l[ i + 1 ], bx = l[ i + 2 ], bz = l[ i + 3 ], ya = this.ground( ax, az ), yb = this.ground( bx, bz ), it = item( ax, ya, az );
				it.what = 'tape';
				soft.add( box( 0.035, 1.05, 0.035, ax, ya + 0.52, az, k % 2 ? 0xf3f3ef : 0xd8281e ), it );
				// the tape: thin bands, red and white every half metre, a little sag in the middle
				const d = Math.hypot( bx - ax, bz - az ), m = Math.max( 2, Math.round( d / 0.5 ) ), nx = ( bz - az ) / ( d || 1 ) * 0.004, nz = - ( bx - ax ) / ( d || 1 ) * 0.004;
				for ( let q = 0; q < m; q ++ ) {

					const t0 = q / m, t1 = ( q + 1 ) / m, sag = t => 0.06 * 4 * t * ( 1 - t );
					const P = t => [ ax + ( bx - ax ) * t, ya + ( yb - ya ) * t + 0.88 - sag( t ), az + ( bz - az ) * t ];
					const A = P( t0 ), B = P( t1 ), g = new THREE.BufferGeometry();
					g.setAttribute( 'position', new THREE.Float32BufferAttribute( [ A[ 0 ] + nx, A[ 1 ] - 0.035, A[ 2 ] + nz, B[ 0 ] + nx, B[ 1 ] - 0.035, B[ 2 ] + nz, B[ 0 ] + nx, B[ 1 ] + 0.035, B[ 2 ] + nz, A[ 0 ] + nx, A[ 1 ] + 0.035, A[ 2 ] + nz ], 3 ) );
					g.setIndex( [ 0, 1, 2, 0, 2, 3 ] ); const ng = g.toNonIndexed(); ng.computeVertexNormals(); soft.add( paint( ng, q % 2 ? 0xf3f3ef : 0xd8281e ), it );

				}

				this.soft( ax, az, ya, 1.05, 0.08, it );

			}

		}

		const chev = new Batch();
		for ( const v of I.chev || [] ) {

			const [ x, z, hd, dir ] = v, y = this.ground( x, z ), yaw = Math.PI / 2 - hd + Math.PI, r = dir > 0 ? 1 : 0, it = item( x, y, z ); // facing the cars that come; the arrows point the way the road turns
			const f = new THREE.PlaneGeometry( 1.2, 0.6 ), uv = f.attributes.uv;
			for ( let q = 0; q < 4; q ++ ) uv.setY( q, q < 2 ? 1 - r / 2 : 1 - ( r + 1 ) / 2 );
			f.rotateY( yaw ); f.translate( x, y + 1.0, z ); chev.add( f, it );
			soft.add( box( 0.06, 1.3, 0.06, x, y + 0.65, z, 0x8d9197 ), it ); this.soft( x, z, y, 1.3, 0.1, it );

		}

		{ const m = chev.mesh( M.chev ); if ( m ) { m.userData.sh = 1; c.group.add( m ); } }

		// ---- traffic signs: a grey pole, the plate (and the roundabout disc under a give-way sign), knocked flat when hit ----
		const ts = new Batch();
		if ( I.tsign ) I.tsign = outOfLanes( this.world.roads, I.tsign );
		for ( const v of I.tsign || [] ) {

			const [ x, z, yaw, type ] = v, y = this.ground( x, z ), it = item( x, y, z );
			if ( type === 3 || type === 4 ) this.banSigns.push( [ x, z ] );
			it.what = type === 1 ? 'stopsign' : type < 3 ? 'yield' : type < 6 ? 'sign' : 'limitsign';
			{ const g = new THREE.BoxGeometry( 0.06, 2.6, 0.06 ).translate( x, y + 1.3, z ), uv = g.attributes.uv; for ( let q = 0; q < uv.count; q ++ ) uv.setXY( q, 0.5, 1 - 6.5 / TROWS ); g.setIndex( Array.from( g.index.array ).filter( ( _, q ) => q < 12 || q > 23 ) ); ts.add( g, it ); } // (no top and bottom on the pole; pole and plate in one mesh: one draw a cell, three before)
			const plate = ( row, h, sz, w = sz ) => { const f = new THREE.PlaneGeometry( w, sz ), uv = f.attributes.uv; for ( let q = 0; q < 4; q ++ ) uv.setY( q, q < 2 ? 1 - row / TROWS : 1 - ( row + 1 ) / TROWS ); f.rotateY( yaw ); f.translate( x + Math.sin( yaw ) * 0.04, y + h, z + Math.cos( yaw ) * 0.04 ); ts.add( f, it ); };
			if ( type > 5 ) { const zone = type > 16 && type < 23; plate( type + 1, 2.25, zone ? 1.05 : 0.74, zone ? 0.7 : type > 22 ? 0.84 : 0.74 ); } // speed limits: a disc 0.7 m, "ALA" a tall plate, the yard's a wide one
			else plate( type > 2 ? type : type === 1 ? 1 : 0, 2.25, type > 2 ? 0.8 : 0.9 );
			if ( type === 2 ) plate( 2, 1.55, 0.7 );
			this.soft( x, z, y, 2.6, 0.08, it );

		}

		{ const m = ts.mesh( M.tsign ); if ( m ) { m.castShadow = true; m.userData.sh = 1; c.group.add( m ); } }
		this.furniture( c, I, soft, M );
		if ( c.R.style === 'forest' ) this.treePads( c, solid );
		await idle();


		// ---- advertising boards ----
		const faces = new Batch(), ads = ADS( c.id );
		for ( const b of I.boards || [] ) {

			const [ x, z, yaw, i ] = b, y = this.ground( x, z ), s = Math.sin( yaw ), co = Math.cos( yaw ), R = SPONSORS.length, r = ads[ Math.floor( hash( i, 3 ) * ads.length ) ], it = item( x, y, z, [ s, co ] );
			const f = new THREE.PlaneGeometry( 4.2, 1.0 ), uv = f.attributes.uv;
			for ( let k = 0; k < 4; k ++ ) uv.setY( k, k < 2 ? 1 - r / R : 1 - ( r + 1 ) / R );
			f.rotateY( yaw ); f.translate( x, y + 0.75, z ); faces.add( f, it );
			soft.add( local( [ box( 0.08, 1.25, 0.08, - 1.7, 0.62, - 0.07, 0x303236 ), box( 0.08, 1.25, 0.08, 1.7, 0.62, - 0.07, 0x303236 ), box( 4.2, 1.0, 0.03, 0, 0.75, - 0.03, 0x25272b ) ], x, y, z, yaw ), it );
			for ( let k = - 2; k <= 2; k ++ ) this.soft( x + co * k * 0.9, z - s * k * 0.9, y, 1.3, 0.12, it );

		}

		{ const m = faces.mesh( M.boards ); if ( m ) { m.userData.sh = 1; c.group.add( m ); } }

		// ---- braking boards: 150, 100, 50 ----
		const br = new Batch();
		for ( const b of I.brake || [] ) {

			const [ x, z, hd, m ] = b, y = this.ground( x, z ), yaw = Math.PI / 2 - hd + Math.PI, r = [ 150, 100, 50 ].indexOf( m ), it = item( x, y, z ); // facing the cars that come
			const f = new THREE.PlaneGeometry( 0.9, 0.5 ), uv = f.attributes.uv;
			for ( let k = 0; k < 4; k ++ ) uv.setY( k, k < 2 ? 1 - r / 3 : 1 - ( r + 1 ) / 3 );
			f.rotateY( yaw ); f.translate( x, y + 1.25, z ); br.add( f, it );
			soft.add( box( 0.06, 1.5, 0.06, x, y + 0.75, z, 0x8d9197 ), it ); this.soft( x, z, y, 1.5, 0.1, it );

		}

		{ const m = br.mesh( M.brake ); if ( m ) { m.userData.sh = 1; c.group.add( m ); } }

		// ---- marshal posts: an orange and white hut on a plinth, a yellow flag on a stick ----
		for ( const p of I.posts || [] ) {

			const [ x, z, yaw ] = p, y = this.ground( x, z ), it = item( x, y, z );
			soft.add( local( [ box( 2.0, 0.25, 2.0, 0, 0.12, 0, 0x8f8f8a ), box( 1.7, 1.0, 1.7, 0, 0.75, 0, 0xf26a1b ), box( 0.08, 1.1, 0.08, - 0.8, 1.8, - 0.8, 0xe9e9e4 ), box( 0.08, 1.1, 0.08, 0.8, 1.8, - 0.8, 0xe9e9e4 ), box( 0.08, 1.1, 0.08, - 0.8, 1.8, 0.8, 0xe9e9e4 ), box( 0.08, 1.1, 0.08, 0.8, 1.8, 0.8, 0xe9e9e4 ), box( 2.0, 0.1, 2.0, 0, 2.4, 0, 0xe9e9e4 ),
				box( 0.04, 1.6, 0.04, 0.7, 2.2, 0.95, 0x8d9197 ), box( 0.6, 0.4, 0.02, 0.4, 2.8, 0.95, 0xf2c200 ) ], x, y, z, yaw ), it );
			for ( const a of [ - 0.6, 0.6 ] ) for ( const b of [ - 0.6, 0.6 ] ) this.soft( x + a, z + b, y, 2.4, 0.5, it ); // light: goes over from about 11 km/h

		}

		// ---- the start gantry ----
		for ( const g of I.gantry || [] ) {

			const [ x, z, y, hd, hw ] = g, yaw = Math.PI / 2 - hd, parts = []; // local +z along the lap
			for ( const sx of [ - 1, 1 ] ) parts.push( box( 0.5, 6.6, 0.5, sx * hw, 3.3, 0, 0x2b2d31 ), box( 1.0, 0.4, 1.0, sx * hw, 0.2, 0, 0x8f8f8a ) );
			parts.push( box( hw * 2 + 0.5, 0.2, 0.5, 0, 6.5, 0, 0x2b2d31 ), box( hw * 2 + 0.5, 0.2, 0.5, 0, 5.3, 0, 0x2b2d31 ) );
			for ( let q = - Math.floor( hw ); q <= hw; q += 1.2 ) parts.push( box( 0.1, 1.2, 0.1, q, 5.9, 0, 0x2b2d31 ) );
			parts.push( box( 2.8, 0.6, 0.3, 0, 4.9, - 0.2, 0x101012 ) );
			for ( let i = 0; i < 5; i ++ ) parts.push( box( 0.32, 0.32, 0.12, - 1.1 + i * 0.55, 4.9, - 0.38, 0x7a1612 ) );
			solid.push( local( parts, x, y, z, yaw ) );
			const tex = canvasTex( 2048, 160, ( q, w, h ) => { q.fillStyle = '#111317'; q.fillRect( 0, 0, w, h ); for ( let i = 0; i < 8; i ++ ) for ( let j = 0; j < 4; j ++ ) { q.fillStyle = ( i + j ) % 2 ? '#f3f3ef' : '#111317'; q.fillRect( i * 40, j * 40, 40, 40 ); q.fillRect( w - 320 + i * 40, j * 40, 40, 40 ); } q.fillStyle = '#f2c200'; q.font = 'bold 104px Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText( c.R.name + '  |  TALLINN RACING', w / 2, h / 2 + 6, w - 720 ); } );
			for ( const back of [ 0, 1 ] ) { const p = new THREE.PlaneGeometry( hw * 2 - 0.6, 1.0 ); p.rotateY( back ? 0 : Math.PI ); p.translate( 0, 5.9, back ? 0.27 : - 0.27 ); p.rotateY( yaw ); p.translate( x, y, z ); this.mesh( c, p, new THREE.MeshLambertMaterial( { map: tex } ), false ); }
			const cs = Math.cos( yaw ), sn = Math.sin( yaw );
			for ( const sx of [ - 1, 1 ] ) this.post( x + cs * sx * hw, z - sn * sx * hw, y, 6.6, 0.4 );

		}

		await idle();
		// ---- the paddock: gravel pad, tents, transporters, a grandstand ----
		for ( const p of I.pads || [] ) {

			const [ A, B ] = p, pos = [], uv = [], idx = [], N = 6;
			for ( let i = 0; i < A.length; i += 2 ) for ( let q = 0; q <= N; q ++ ) { const x = A[ i ] + ( B[ i ] - A[ i ] ) * q / N, z = A[ i + 1 ] + ( B[ i + 1 ] - A[ i + 1 ] ) * q / N; pos.push( x, this.ground( x, z ) + 0.03, z ); uv.push( x / 5, z / 5 ); }
			for ( let i = 0; i + 1 < A.length / 2; i ++ ) for ( let q = 0; q < N; q ++ ) { const a = i * ( N + 1 ) + q, b = a + N + 1; idx.push( a, b, a + 1, a + 1, b, b + 1 ); }
			const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( uv, 2 ) ); g.setIndex( idx ); g.computeVertexNormals();
			const m = this.mesh( c, g, M.pad, false, 2 ); m.material.side = THREE.DoubleSide;

		}

		const names = [];
		for ( const t of I.tents || [] ) {

			const [ x, z, yaw, ti ] = t, T = TEAMS[ ti ], y = this.ground( x, z ), w = 4.4, d = 6.2, parts = [];
			const roof = new THREE.ConeGeometry( 1, 0.7, 4, 1 ).toNonIndexed(); roof.rotateY( Math.PI / 4 ); roof.scale( w / 1.4142, 1, d / 1.4142 ); roof.translate( 0, 2.6 + 0.35, 0 ); parts.push( paint( roof, T.a ) );
			for ( const sx of [ - 1, 1 ] ) for ( const sz of [ - 1, 1 ] ) parts.push( box( 0.07, 2.6, 0.07, sx * w / 2, 1.3, sz * d / 2, 0xb9bcc0 ) );
			parts.push( box( w, 0.34, 0.04, 0, 2.43, - d / 2, T.a ), box( 0.04, 0.34, d, - w / 2, 2.43, 0, T.a ), box( 0.04, 0.34, d, w / 2, 2.43, 0, T.a ) );
			parts.push( box( w, 2.26, 0.03, 0, 1.13, - d / 2 + 0.02, 0xeeeeea ), box( 0.03, 2.26, d * 0.6, - w / 2 + 0.02, 1.13, - d * 0.2, 0xe4e4df ), box( 0.03, 2.26, d * 0.6, w / 2 - 0.02, 1.13, - d * 0.2, 0xe4e4df ) );
			parts.push( box( w - 0.1, 0.03, d - 0.1, 0, 0.03, 0, 0x34363a ) );
			parts.push( box( 0.95, 1.1, 0.5, - w / 2 + 0.7, 0.58, - d / 2 + 0.45, 0xc3231c ), box( 0.7, 0.95, 0.5, w / 2 - 0.6, 0.5, - d / 2 + 0.45, 0x25272b ) );
			for ( let k = 0; k < 3; k ++ ) parts.push( box( 0.62, 0.22, 0.62, w / 2 - 0.55, 0.14 + k * 0.23, d / 2 - 0.9, 0x18181a ) ); // spare tyres
			solid.push( local( parts, x, y, z, yaw ) );
			const f = new THREE.PlaneGeometry( w - 0.1, 0.32 ), uv = f.attributes.uv, R = TEAMS.length;
			for ( let k = 0; k < 4; k ++ ) uv.setY( k, k < 2 ? 1 - ti / R : 1 - ( ti + 1 ) / R );
			f.translate( 0, 2.43, d / 2 + 0.03 ); f.rotateY( yaw ); f.translate( x, y, z ); names.push( f );
			const s = Math.sin( yaw ), co = Math.cos( yaw ), L2 = ( lx, lz ) => [ x + co * lx + s * lz, z - s * lx + co * lz ];
			for ( const sx of [ - 1, 1 ] ) for ( const sz of [ - 1, 1 ] ) { const [ px, pz ] = L2( sx * w / 2, sz * d / 2 ); this.post( px, pz, y, 2.6, 0.12 ); }
			for ( let k = - 1.5; k <= 1.5; k += 1 ) { const [ px, pz ] = L2( k, - d / 2 ); this.post( px, pz, y, 2.2, 0.5 ); }

		}

		// ---- the teams' transporters: a tractor unit with a box semi-trailer in the team's livery (Martin, 20 Dec 2026). The
		// trailer is drawn here; the tractor (MAN TGX, public/models/truck_man.glb) and the trailer's wheels come in trucks()
		// below, once the model is there. The rig is cut to its room in the row (v[ 4 ], the gap to the next one): the trailer
		// 8..13.6 m, the whole rig that plus 4.15 m. Local frame: z along, the tractor's nose +z, the rig's middle at x, z.
		const sides = [], lo = [];
		for ( const l of I.lorries || [] ) {

			const [ x, z, yaw, ti ] = l, T = TEAMS[ ti ], y = this.ground( x, z ), r = rig( l[ 4 ] ), { TL, zr, zf, axles } = r, w = 2.55, y0 = 1.22, y1 = 3.97, g = [];
			const mid = ( zr + zf ) / 2;
			g.push( box( w, y1 - y0, TL, 0, ( y0 + y1 ) / 2, mid, T.a ) ); // the box
			g.push( box( w + 0.02, 0.09, TL + 0.02, 0, y1 - 0.04, mid, 0xd9d9d3 ), box( w + 0.03, 0.12, TL + 0.03, 0, y0 + 0.05, mid, 0x2b2d31 ) ); // roof rail, sill
			for ( const sx of [ - 1, 1 ] ) for ( const zz of [ zr + 0.04, zf - 0.04 ] ) g.push( box( 0.08, y1 - y0, 0.08, sx * ( w / 2 - 0.02 ), ( y0 + y1 ) / 2, zz, 0xd9d9d3 ) ); // corner posts
			g.push( box( 1.0, 0.28, TL - 0.4, 0, y0 - 0.18, mid, 0x232427 ) ); // the frame
			for ( const sx of [ - 1, 1 ] ) {

				const a = zr + axles[ axles.length - 1 ] + 0.75, b = zf - 2.8; // side guards between the legs and the wheels
				if ( b > a ) g.push( box( 0.05, 0.1, b - a, sx * 1.18, 0.62, ( a + b ) / 2, 0x9a9da1 ), box( 0.05, 0.1, b - a, sx * 1.18, 0.92, ( a + b ) / 2, 0x9a9da1 ) );
				g.push( box( 0.12, 1.0, 0.12, sx * 0.85, 0.6, zf - 2.3, 0x6e7176 ), box( 0.3, 0.05, 0.3, sx * 0.85, 0.03, zf - 2.3, 0x4a4c50 ) ); // landing legs
				g.push( box( 0.62, 0.06, axles[ axles.length - 1 ] - axles[ 0 ] + 1.3, sx * 0.97, 1.18, zr + ( axles[ 0 ] + axles[ axles.length - 1 ] ) / 2, 0x16171a ) ); // mudguards

			}

			g.push( box( w - 0.1, 0.14, 0.12, 0, 0.55, zr + 0.25, 0x9a9da1 ), box( 0.06, 0.5, 0.1, - 0.6, 0.85, zr + 0.25, 0x6e7176 ), box( 0.06, 0.5, 0.1, 0.6, 0.85, zr + 0.25, 0x6e7176 ) ); // the rear bumper
			for ( const sx of [ - 1, 1 ] ) g.push( box( 0.38, 0.12, 0.03, sx * 0.95, 1.02, zr - 0.02, 0xc3231c ) ); // tail lamps
			g.push( box( 0.03, y1 - y0 - 0.15, 0.02, 0, ( y0 + y1 ) / 2, zr - 0.01, 0x3a3c40 ) ); // the doors' seam
			solid.push( local( g, x, y, z, yaw ) );
			// the far rig (past 120 m once trucks() has the model): a box for the cab, blocks for the wheels
			const f = [ box( 2.45, 2.75, 2.2, 0, 2.0, zf + 2.9, T.a ), box( 2.3, 0.85, 0.05, 0, 2.55, zf + 4.02, 0x14202c ), box( 2.3, 0.7, 2.9, 0, 0.8, zf + 1.0, 0x232427 ) ];
			for ( const az of [ r.za - 0.0, r.za + 3.45, ...axles.map( q => zr + q ) ] ) for ( const sx of [ - 1, 1 ] ) f.push( box( 0.55, 1.04, 1.04, sx * 0.95, 0.52, az, 0x151517 ) );
			lo.push( local( f, x, y, z, yaw ) );
			// the livery on both sides and the name on the doors
			const R = TEAMS.length, bh = Math.min( 2.55, ( TL - 0.5 ) / 5 );
			for ( const sx of [ - 1, 1 ] ) {

				const p = new THREE.PlaneGeometry( TL - 0.5, bh ), uv = p.attributes.uv;
				for ( let k = 0; k < 4; k ++ ) uv.setY( k, k < 2 ? 1 - ti / R : 1 - ( ti + 1 ) / R );
				p.rotateY( sx * Math.PI / 2 ); p.translate( sx * ( w / 2 + 0.012 ), y0 + 0.2 + ( y1 - y0 - 0.2 ) * 0.52, mid ); p.rotateY( yaw ); p.translate( x, y, z ); sides.push( p );

			}

			{ const p = new THREE.PlaneGeometry( w - 0.2, ( w - 0.2 ) / 16 ), uv = p.attributes.uv; for ( let k = 0; k < 4; k ++ ) uv.setY( k, k < 2 ? 1 - ti / R : 1 - ( ti + 1 ) / R ); p.rotateY( Math.PI ); p.translate( 0, y1 - 0.45, zr - 0.02 ); p.rotateY( yaw ); p.translate( x, y, z ); names.push( p ); }
			const s = Math.sin( yaw ), co = Math.cos( yaw );
			for ( let t = - r.len / 2 + 0.6; t < r.len / 2; t += 1.4 ) this.post( x + s * t, z + co * t, y, 3.9, 1.2 );

		}

		if ( sides.length ) this.mesh( c, mergeGeometries( sides ), M.sides, false );
		if ( lo.length ) c.lorryLo = this.mesh( c, mergeGeometries( lo ), M.vc ); // shown until trucks() has the model (and for good if it fails)
		if ( names.length ) this.mesh( c, mergeGeometries( names ), M.teams, false );
		for ( const sd of I.stands || [] ) {

			// a scaffold grandstand: six rows stepping up away from the track, seats in the city's blue and white, a back wall
			const [ x, z, yaw, len ] = sd, y = this.ground( x, z ), parts = [], ROWS = 6;
			for ( let r = 0; r < ROWS; r ++ ) {

				const zz = 1.6 - r * 0.85, yy = 0.5 + r * 0.42;
				parts.push( box( len, 0.08, 0.8, 0, yy, zz, 0x9a9da1 ), box( len - 0.2, 0.34, 0.36, 0, yy + 0.22, zz - 0.15, r % 2 ? 0xf3f3ef : 0x0061a8 ) );
				for ( let q = - len / 2; q <= len / 2 + 0.01; q += len / Math.round( len / 3.2 ) ) parts.push( box( 0.07, yy, 0.07, q, yy / 2, zz, 0x74777c ) );

			}

			parts.push( box( len, 1.3, 0.05, 0, 0.5 + ROWS * 0.42 + 0.3, 1.6 - ROWS * 0.85 + 0.3, 0x25272b ), box( len, 0.9, 0.05, 0, 0.55, 2.1, 0x0061a8 ) );
			solid.push( local( parts, x, y, z, yaw ) );
			const s = Math.sin( yaw ), co = Math.cos( yaw );
			for ( let q = - len / 2; q <= len / 2; q += 1.3 ) for ( const lz of [ 2.0, 0.4, - 1.4, - 3.2 ] ) this.post( x + co * q + s * lz, z - s * q + co * lz, y, 3, 0.9 );

		}

		if ( solid.length ) this.mesh( c, mergeGeometries( solid ), M.vc );
		{ const m = soft.mesh( M.vc ); if ( m ) { m.castShadow = m.receiveShadow = true; m.userData.sh = 1; c.group.add( m ); } }
		await idle();

		// ---- flags: the national and the city flag along the start, the teams' in the paddock ----
		const FL = ( I.flags || [] ).map( f => ( { x: f[ 0 ], z: f[ 1 ], y: this.ground( f[ 0 ], f[ 1 ] ), code: f[ 2 ] === 'N' ? 'ee' : f[ 2 ] === 'T' ? 'tln' : f[ 2 ] === 'H' ? 'harku' : f[ 2 ] === 'M' ? 't' + f[ 3 ] : f[ 3 ] % 2 ? 'tln' : 'ee', h: f[ 2 ] === 'M' ? 5.5 : 7 } ) );
		const fg = buildFlags( FL );
		if ( fg ) { c.group.add( fg.group ); fg.items.forEach( ( it, k ) => this.soft( FL[ k ].x, FL[ k ].z, FL[ k ].y, FL[ k ].h, 0.1, it ) ); }

		stagger( c.group ); // buffers and textures go to the card with the reveal budget (reveal.js)
		this.scene.add( c.group ); c.state = 2;
		this.cars( c ); // on their own: the next piece of the circuit does not wait for car models
		this.trucks( c ).catch( e => console.warn( 'trucks', e ) );

	}

	// Crash barriers of the streets and highways that the map has no level for (Kaardipatrull mxrqnw5f, Väo, 9549,-817): an
	// OSM guard rail along a road on a bridge was laid on the ground under the deck, so it ran down the abutment's slope to
	// the street below and across it. The deck's own parapet is the barrier there. A rail goes where it lies 1 m+ inside a lane
	// of a street on the ground, where it drops 1.5 m+ under its own run within 10 m (falling off an embankment), and where it
	// is 2 m+ under its own run within 40 m with a deck over it or within 5 m (the bridge's rail in the gap between two decks).
	// A rail along the street under the bridge keeps its level and stays. Runs are cut there; scraps under 3 m go.
	railLevels( runs ) {

		const W = this.world, R = W.roads, out = [];
		for ( const l of runs ) {

			const S = [];
			for ( let i = 0; i + 3 < l.length; i += 2 ) {

				const ax = l[ i ], az = l[ i + 1 ], bx = l[ i + 2 ], bz = l[ i + 3 ], m = Math.max( 1, Math.round( Math.hypot( bx - ax, bz - az ) ) );
				for ( let q = S.length ? 1 : 0; q <= m; q ++ ) S.push( [ ax + ( bx - ax ) * q / m, az + ( bz - az ) * q / m ] );

			}
			if ( S.length < 2 ) continue;
			const Y = S.map( ( [ x, z ] ) => this.ground( x, z ) );
			const bottom = ( k, r ) => { let t = Infinity; for ( let q = Math.max( 0, k - r ); q <= Math.min( S.length - 1, k + r ); q ++ ) t = Math.min( t, Y[ q ] ); return t; };
			const top = ( k, r ) => { let t = - Infinity; for ( let q = Math.max( 0, k - r ); q <= Math.min( S.length - 1, k + r ); q ++ ) t = Math.max( t, Y[ q ] ); return t; };
			const decked = ( x, z, y ) => { const h = W.height( x, z ); return W.ground( x, z, Math.max( h, y ) + 15 ) > Math.max( h, y ) + 2; };
			const keep = S.map( ( [ x, z ], k ) => {

				if ( pitAt( x, z, 2 ) ) return false; // along a sunk ramp: it has its own railing (garage-ramps.js)

				const d = R && R.laneDepth ? R.laneDepth( x, z ) : null;
				if ( d !== null && d > 1 ) return false; // across a street's lane
				const y = Y[ k ];
				if ( top( k, 10 ) - y >= 1.5 ) return false; // falling off an embankment
				// (24 Dec 2026) and the other side of that jump: the rail of the road below, laid on the ground, climbed the abutment and stood across the lanes of the
				// road that crosses over it (13811,-2347: nine drives of scripts/bridges/phys-drive.py ended on it). No rail climbs 1.5 m in 10 m: up there it goes too, in a lane or beside one
				if ( y - bottom( k, 10 ) >= 1.5 ) return false;
				// beside or under a deck, well under where the run comes from: the rail is the bridge's, laid on the ground below
				return ! ( top( k, 40 ) - y >= 2 && [ [ 0, 0 ], [ 5, 0 ], [ - 5, 0 ], [ 0, 5 ], [ 0, - 5 ] ].some( ( [ a, b ] ) => decked( x + a, z + b, y ) ) );

			} );
			let run = [];
			const flush = () => { if ( run.length >= 8 ) { let L = 0; for ( let i = 2; i < run.length; i += 2 ) L += Math.hypot( run[ i ] - run[ i - 2 ], run[ i + 1 ] - run[ i - 1 ] ); if ( L >= 3 ) out.push( run ); } run = []; };
			for ( let k = 0; k < S.length; k ++ ) { if ( keep[ k ] ) run.push( S[ k ][ 0 ], S[ k ][ 1 ] ); else flush(); }
			flush();

		}
		return out;

	}

	// ---- street furniture (scripts/street/build-streetkit.py): all of it goes down when a car drives into it ----
	furniture( c, I, soft, M ) {

		// on or under a bridge deck it is not clear which level a post stands on: leave those out
		const W = this.world, decked = ( x, z ) => { const h = W.height( x, z ); return W.ground( x, z, h + 15 ) > h + 2; };
		if ( I.bol ) I.bol = I.bol.filter( v => ! decked( v[ 0 ], v[ 1 ] ) );
		if ( I.isl ) I.isl = I.isl.filter( v => ! decked( v[ 0 ], v[ 1 ] ) );
		if ( I.lgate ) I.lgate = I.lgate.filter( v => ! decked( v[ 0 ], v[ 1 ] ) );
		// nothing stands in a street's lane (Kaardipatrull mxmd2rqm, Tabasalu: a row of bollards on the asphalt): bollards,
		// blocks and planters go to the kerb or are left out; an island post only goes when it stands in a lane as drawn
		if ( I.bol ) I.bol = outOfLanes( W.roads, I.bol );
		if ( I.isl && W.roads ) I.isl = I.isl.filter( v => ! ( W.roads.laneDepth( v[ 0 ], v[ 1 ] ) > 0.3 ) );

		// bollards: a dark steel post with two reflective bands; concrete blocks; flower planters
		for ( const v of I.bol || [] ) {

			const [ x, z, k ] = v, y = this.ground( x, z ), it = item( x, y, z ); it.what = k === 2 ? 'planter' : 'bollard'; // (what: the achievements' counter)
			if ( k === 0 ) {

				const g = new THREE.CylinderGeometry( 0.065, 0.075, 0.95, 8 ).toNonIndexed(); g.translate( x, y + 0.475, z ); soft.add( paint( g, 0x2a2d30 ), it );
				for ( const h of [ 0.7, 0.84 ] ) { const b = new THREE.CylinderGeometry( 0.078, 0.078, 0.06, 8 ).toNonIndexed(); b.translate( x, y + h, z ); soft.add( paint( b, 0xe9e9e4 ), it ); }
				this.soft( x, z, y, 0.95, 0.08, it );

			} else if ( k === 1 ) {

				const ry = hash( x, z ) * Math.PI;
				soft.add( box( 1.2, 0.6, 0.6, x, y + 0.3, z, 0xa7a49d, ry ), it );
				this.soft( x, z, y, 0.6, 0.2, it ); this.loss( x, z, 0.1 );

			} else {

				const g = new THREE.CylinderGeometry( 0.42, 0.36, 0.55, 10 ).toNonIndexed(); g.translate( x, y + 0.27, z ); soft.add( paint( g, 0x8a8278 ), it );
				const s2 = new THREE.SphereGeometry( 0.4, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2 ).toNonIndexed(); s2.scale( 1, 0.6, 1 ); s2.translate( x, y + 0.55, z ); soft.add( paint( s2, 0x3f7a35 ), it );
				this.soft( x, z, y, 0.9, 0.24, it ); this.loss( x, z, 0.08 );

			}

		}

		// parking barriers as Tallinn has them (Mapillary, 26 Dec 2026): an orange motor box, a white arm with red reflectors, on some a
		// fork post the arm's end rests on. Where they stand: scripts/street/build-furniture.py. The whole of it goes down when hit.
		for ( const v of I.lgate || [] ) {

			const [ x, z, yaw, len, kind ] = v, y = this.ground( x, z ), it = item( x, y, z ), fx = Math.sin( yaw ), fz = Math.cos( yaw ), e = len - 0.1; it.what = 'lgate';
			soft.add( box( 0.34, 1.02, 0.3, x, y + 0.51, z, 0xf26a34, yaw ), it ); soft.add( box( 0.36, 0.05, 0.32, x, y + 1.045, z, 0x3a3d41, yaw ), it );
			const by = this.ground( x + fx * e, z + fz * e ) - y, tilt = Math.max( - 0.12, Math.min( 0.12, Math.atan2( by * 0.5, len ) ) ), at = a => y + 0.93 + Math.tan( tilt ) * a; // (on a slope the arm leans a little with it)
			const bar = ( w, h, a0, a1, c ) => { const g = new THREE.BoxGeometry( w, h, a1 - a0 ).toNonIndexed(); g.rotateX( - tilt ); g.rotateY( yaw ); const m = ( a0 + a1 ) / 2; g.translate( x + fx * m, at( m ), z + fz * m ); soft.add( paint( g, c ), it ); };
			// kind 2, open: OSM's opening hours have it open at noon (Kristiine's ramp, 26 Dec 2026): the arm stands up, nobody drives through it
			if ( kind === 2 ) { soft.add( box( 0.06, len - 0.1, 0.1, x + fx * 0.2, y + 0.93 + ( len - 0.1 ) / 2, z + fz * 0.2, 0xf2f2ee, yaw ), it ); for ( let a = 0.7; a < len - 0.2; a += 1.1 ) soft.add( box( 0.066, 0.28, 0.106, x + fx * 0.2, y + 0.93 + a, z + fz * 0.2, 0xc9241c, yaw ), it ); this.soft( x, z, y, 1.0, 0.18, it ); continue; }
			bar( 0.05, 0.1, - 0.35, len, 0xf2f2ee );
			const n = Math.max( 2, Math.round( len / 1.1 ) ); for ( let q = 0; q < n; q ++ ) { const a = 0.35 + ( q + 0.5 ) * ( len - 0.45 ) / n; bar( 0.056, 0.105, a - 0.14, a + 0.14, 0xc9241c ); }
			if ( kind === 1 ) { const px = x + fx * e, pz = z + fz * e, py = this.ground( px, pz ), f = item( px, py, pz ); soft.add( box( 0.12, 0.88, 0.12, px, py + 0.44, pz, 0xf26a34, yaw ), f ); f.what = 'fork'; this.soft( px, pz, py, 0.9, 0.1, f ); }
			for ( let a = 0.8; a < len - 0.3; a += 0.7 ) this.soft( x + fx * a, z + fz * a, y + 0.3, 0.8, 0.05, it );
			this.soft( x, z, y, 1.0, 0.18, it );

		}

		this.mobiles( I, soft );

		// keep-right posts on island noses: a grey post, the blue disc (413) facing the traffic, a yellow-black reflector
		const sg = new Batch();
		for ( const v of I.isl || [] ) {

			const [ x, z, yaw ] = v, y = this.ground( x, z ), it = item( x, y, z ), fx = Math.sin( yaw ), fz = Math.cos( yaw ); it.what = 'sign';
			soft.add( box( 0.06, 1.9, 0.06, x, y + 0.95, z, 0x9a9da2 ), it );
			soft.add( box( 0.2, 0.42, 0.05, x + fx * 0.04, y + 0.55, z + fz * 0.04, 0xf2c200, yaw ), it );
			for ( let q = 0; q < 3; q ++ ) soft.add( box( 0.205, 0.05, 0.052, x + fx * 0.04, y + 0.41 + q * 0.13, z + fz * 0.04, 0x16181c, yaw ), it );
			const f = new THREE.PlaneGeometry( 0.6, 0.6 ); f.rotateY( yaw ); f.translate( x + fx * 0.05, y + 1.55, z + fz * 0.05 ); sg.add( f, it );
			this.soft( x, z, y, 1.9, 0.08, it );

		}

		{ const m = sg.mesh( M.isl ); if ( m ) { m.userData.sh = 1; c.group.add( m ); } }

		// flags on the street lamps: a holder from the pole at 4.5 m pointing over the road, the cloth hanging from it.
		// The lamps are the streets' own (roads.js props): a flag waits until its lamp has been built (`lampFlagsTry`)
		if ( I.lflag && I.lflag.length ) { c.flagWait = I.lflag.slice(); c.flagTries = 0; this.lampFlagsTry( c ); }

	}

	// ---- what else stands about the city (scripts/street/build-furniture.py `mob`: [ x, z, yaw, kind, arg ], the front looks along yaw; all from
	// OpenStreetMap, 26 Dec 2026). Few boxes each: they are merged into the piece's one mesh of soft things, so no draw call of their own.
	mobiles( I, soft ) {

		const W = this.world, decked = ( x, z ) => { const h = W.height( x, z ); return W.ground( x, z, h + 15 ) > h + 2; };
		for ( const [ x, z, yaw, kind, arg ] of I.mob || [] ) {

			if ( decked( x, z ) || W.roads && ( W.roads.clearAt && W.roads.clearAt( x, z ) || W.roads.laneDepth( x, z ) > 0.1 ) || W.heightRaw( x, z ) < - 0.35 ) continue; // (a place that lays its own ground, a lane, water)
			const y = this.ground( x, z ), it = item( x, y, z ), s = Math.sin( yaw ), c = Math.cos( yaw ), wx = ( a, b ) => x + a * c + b * s, wz = ( a, b ) => z - a * s + b * c;
			// a box in the thing's own frame: a across, b towards its front
			const B = ( w, h, d, a, h0, b, col ) => soft.add( box( w, h, d, wx( a, b ), y + h0 + h / 2, wz( a, b ), col, yaw ), it );
			const T = ( r1, r0, h, h0, col, n = 8, a = 0, b = 0 ) => { const g = new THREE.CylinderGeometry( r1, r0, h, n ).toNonIndexed(); g.translate( wx( a, b ), y + h0 + h / 2, wz( a, b ) ); soft.add( paint( g, col ), it ); };
			const post = ( a, b, h, r, loss ) => { this.soft( wx( a, b ), wz( a, b ), y, h, r, it ); if ( loss ) this.loss( wx( a, b ), wz( a, b ), loss ); };
			it.what = MOB[ kind ];
			if ( kind === 0 ) { T( 0.11, 0.12, 0.78, 0, 0xc4231b ); T( 0.03, 0.14, 0.16, 0.78, 0xa81d16 ); B( 0.42, 0.13, 0.13, 0, 0.5, 0, 0xa81d16 ); post( 0, 0, 0.95, 0.12, 0.05 ); } // a red pillar hydrant
			else if ( kind === 1 ) { // a parcel locker in its firm's colour, no name on it
				const [ col, door ] = LOCKER[ arg ] || LOCKER[ 6 ];
				B( 2.9, 2.2, 0.62, 0, 0, 0, col ); B( 3.1, 0.07, 1.1, 0, 2.2, 0.2, col ); for ( const a of [ - 1.05, - 0.35, 0.35, 1.05 ] ) B( 0.64, 1.95, 0.02, a, 0.14, 0.312, door ); B( 0.3, 0.42, 0.03, 0, 1.15, 0.325, 0x16181c );
				for ( const a of [ - 1.1, 0, 1.1 ] ) post( a, 0, 2.2, 0.26, 0.12 );
			} else if ( kind === 2 ) { // a recycling container: paper blue, packaging yellow, glass green, clothes white
				const col = [ 0x2458a6, 0xe0b31c, 0x2f7a3e, 0x2458a6, 0xe7e6e0 ][ arg ] || 0x2458a6;
				if ( arg === 4 ) { B( 1.15, 1.75, 1.0, 0, 0.05, 0, col ); B( 0.7, 0.3, 0.03, 0, 1.25, 0.505, 0x2c2f33 ); } else { B( 1.35, 1.0, 1.0, 0, 0.18, 0, 0x4a5055 ); B( 1.4, 0.14, 1.06, 0, 1.18, 0, col ); B( 1.2, 0.12, 0.7, 0, 1.32, - 0.06, col ); }
				post( - 0.4, 0, 1.5, 0.26, 0.09 ); post( 0.4, 0, 1.5, 0.26, 0.09 );
			} else if ( kind === 3 ) for ( let q = 0; q < Math.min( 6, arg ); q ++ ) { const a = ( q - ( Math.min( 6, arg ) - 1 ) / 2 ) * 0.85; B( 0.045, 0.8, 0.045, a, 0, - 0.36, 0xb4babe ); B( 0.045, 0.8, 0.045, a, 0, 0.36, 0xb4babe ); B( 0.045, 0.045, 0.76, a, 0.78, 0, 0xb4babe ); post( a, 0, 0.82, 0.12 ); } // hoops, one a stand
			else if ( kind === 4 ) { B( 0.5, 0.62, 0.36, 0, 0.75, 0, 0xf06a10 ); B( 0.38, 0.05, 0.02, 0, 1.22, 0.185, 0x26282b ); B( 0.08, 0.76, 0.08, 0, 0, 0, 0x4a4e52 ); post( 0, 0, 1.4, 0.2, 0.04 ); }
			else if ( kind === 6 ) { const col = [ 0xd9d8d2, 0x9ba0a3, 0x4e6b52 ][ arg ]; B( 0.95, 1.15, 0.36, 0, 0.12, 0, col ); B( 1.0, 0.05, 0.42, 0, 1.27, 0, col ); B( 0.9, 0.12, 0.3, 0, 0, 0, 0x7d7f80 ); B( 0.015, 1.05, 0.01, 0, 0.17, 0.182, 0x6b6e70 ); post( - 0.25, 0, 1.3, 0.22, 0.05 ); post( 0.25, 0, 1.3, 0.22, 0.05 ); }
			else if ( kind === 7 ) { B( 1.2, 0.55, 0.6, 0, 0, 0, 0x8b9096 ); B( 1.1, 0.28, 0.5, 0, 0.5, 0, 0x47803a ); for ( const [ a, b, q ] of [ [ - 0.32, 0.1, 0xd23b4a ], [ 0.05, - 0.08, 0xf1c232 ], [ 0.36, 0.08, 0xd86fb0 ] ] ) B( 0.2, 0.1, 0.2, a, 0.76, b, q ); post( - 0.3, 0, 0.8, 0.24, 0.08 ); post( 0.3, 0, 0.8, 0.24 ); }
			else if ( kind === 8 ) { const w = arg ? 0xaaa79d : 0x8a6440, l = arg ? 0x97948b : 0x6d4d30; B( 1.8, 0.06, 0.75, 0, 0.7, 0, w ); for ( const b of [ - 0.66, 0.66 ] ) B( 1.8, 0.05, 0.27, 0, 0.42, b, w ); for ( const a of [ - 0.65, 0.65 ] ) { B( 0.08, 0.7, 0.5, a, 0, 0, l ); B( 0.08, 0.08, 1.5, a, 0.35, 0, l ); } post( - 0.5, 0, 0.8, 0.26, 0.05 ); post( 0.5, 0, 0.8, 0.26 ); }
			else if ( kind === 9 ) for ( const [ a, b ] of [ [ - 0.75, - 0.8 ], [ 0.75, 0.8 ] ] ) { for ( const e of [ - 0.6, 0.6 ] ) B( 0.05, 1.05, 0.05, a + e, 0, b, 0xd9b21c ); for ( const h of [ 0.55, 1.0 ] ) B( 1.25, 0.05, 0.05, a, h, b, 0xd9b21c ); post( a, b, 1.05, 0.2, 0.03 ); } // two staggered rails across a cycle path

		}

	}

	lampFlagsTry( c ) {

		const W = this.world, list = [], rest = [];
		for ( const v of c.flagWait ) {

			const [ x, z, yaw, code ] = v;
			let lamp = null, d = 1.2;
			for ( const p of W.treesNear( x, z, 1.2 ) ) if ( p.type === 1 && ! p.fallen ) { const e = Math.hypot( p.x - x, p.z - z ); if ( e < d ) { d = e; lamp = p; } }
			// one holder a lamp (Pirita bridge lists its median lamps once for each carriageway): it carries both flags
			if ( lamp ) { if ( ! this.flagLamps.has( lamp ) ) { this.flagLamps.add( lamp ); list.push( { x: lamp.x, z: lamp.z, y: lamp.y, yaw, code, lamp } ); } } else rest.push( v );

		}

		c.flagWait = rest.length && ++ c.flagTries < 40 ? rest : null;
		const fg = buildLampFlags( list );
		if ( fg ) { c.group.add( fg.group ); fg.items.forEach( ( it, k ) => this.lampFlags.push( { it, lamp: list[ k ].lamp, dx: Math.sin( list[ k ].yaw ), dz: Math.cos( list[ k ].yaw ) } ) ); }

	}

	// how much of its speed a car loses knocking the post at ( x, z ) down (src/vehicle.js `tr.loss`)
	loss( x, z, v ) { const L = this.cells.get( Math.floor( x / 16 ) + ',' + Math.floor( z / 16 ) ); if ( L && L.length ) L[ L.length - 1 ].loss = v; }

	// foam pads round the trees standing within 7.5 m of a forest stage's racing line (red and white, 2 m high), solid like the tree
	treePads( c, solid ) {

		const L = ( c.it.rubber || [] ).flat(), seen = new Set(), W = this.world, out = [];
		for ( const p of L ) {

			W.treesNear( p[ 0 ], p[ 1 ], 9, out );
			for ( const t of out ) {

				if ( t.type === - 1 || t.c === undefined || seen.has( t.x + ',' + t.z ) ) continue;
				if ( Math.hypot( t.x - p[ 0 ], t.z - p[ 1 ] ) > 7.5 ) continue;
				const rr = Math.max( 0.3, t.r ) + 0.16;
				seen.add( t.x + ',' + t.z );
				for ( let b = 0; b < 3; b ++ ) { const g = new THREE.CylinderGeometry( rr, rr, 0.62, 12, 1, false ).toNonIndexed(); g.deleteAttribute( 'uv' ); g.translate( t.x, t.y + 0.33 + b * 0.66, t.z ); solid.push( paint( g, b % 2 ? 0xf3f3ef : 0xd8281e ) ); }

			}

		}

	}

	// ---- the transporters' tractor units and the trailers' wheels (the trailers themselves are in build) ----
	// One mesh a material for the piece (the cab's paint one a team); a LOD swaps them for the drawn far rig at 120 m.
	async trucks( c ) {

		const L = c.it.lorries || [];
		if ( ! L.length ) return;
		const T = await truckModel();
		if ( ! T || ! T.tractor || c.gone ) return;
		const by = new Map(), add = ( m, g ) => { let a = by.get( m ); if ( ! a ) by.set( m, a = [] ); a.push( g ); };
		const mat = new THREE.Matrix4(), turn = new THREE.Matrix4().makeRotationY( - Math.PI / 2 ); // the model's nose +x -> +z
		for ( const l of L ) {

			const [ x, z, yaw, ti ] = l, r = rig( l[ 4 ] ), y = this.ground( x, z ), team = TEAMS[ ti ];
			const place = ( dz ) => mat.makeRotationY( yaw ).setPosition( x, y, z ).multiply( new THREE.Matrix4().makeTranslation( 0, 0, dz ) ).multiply( turn );
			place( r.za );
			for ( const [ g, m ] of T.tractor ) add( m.name === 'paint' ? this.paint( m, team.a ) : m, g.clone().applyMatrix4( mat ) );
			for ( const q of r.axles ) { place( r.zr + q ); for ( const [ g, m ] of T.axle ) add( m, g.clone().applyMatrix4( mat ) ); }

		}

		const hi = new THREE.Group();
		for ( const [ m, gs ] of by ) for ( const g of [ mergeGeometries( gs ) ].flatMap( q => q ? [ q ] : gs ) ) { const k = new THREE.Mesh( g, m ); k.castShadow = k.receiveShadow = true; k.userData.sh = 1; hi.add( k ); }
		const lod = new THREE.LOD(), far = new THREE.Group(), cx = L.reduce( ( a, l ) => a + l[ 0 ], 0 ) / L.length, cz = L.reduce( ( a, l ) => a + l[ 1 ], 0 ) / L.length;
		lod.position.set( cx, this.ground( cx, cz ), cz ); hi.position.sub( lod.position ); lod.addLevel( hi, 0 ); lod.addLevel( far, 120 );
		if ( c.lorryLo ) { c.group.remove( c.lorryLo ); c.lorryLo.position.sub( lod.position ); far.add( c.lorryLo ); }
		stagger( lod ); c.group.add( lod );

	}

	// the cab's paint in a team's colour, one material a colour
	paint( m, col ) {

		const P = this.paints || ( this.paints = {} );
		if ( ! P[ col ] ) { P[ col ] = m.clone(); P[ col ].color.set( col ); }
		return P[ col ];

	}

	// ---- the rally cars under the tents: light parked copies, one at a time ----
	async cars( c ) {

		const idle = nextIdle; // each step after a drawn frame (idle.js), never inside one
		for ( const o of c.it.cars || [] ) {

			const [ x, z, yaw, id ] = o;
			const ok = await carLod( id );
			if ( ! ok ) continue;
			const car = buildStill( id, 0 ); if ( this.setEnv ) this.setEnv( car );
			const y = this.ground( x, z );
			car.root.position.set( x, y + 0.56 + 0.04, z ); car.root.rotation.y = yaw;
			car.shadow.visible = false;
			if ( this.warm ) try { await this.warm( car ); } catch {}
			stagger( car.root ); c.group.add( car.root );
			const fx = Math.sin( yaw ), fz = Math.cos( yaw );
			for ( const s of [ - 1.5, - 0.5, 0.5, 1.5 ] ) this.post( x + fx * s, z + fz * s, y, 1.4, 0.55 );
			await idle();

		}

	}

}
