import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { trainBoards } from './fleet.js';
import { staggerAdds } from './reveal.js';
import { idleStep } from './idle.js';
import { placeTex, bakeCheck, placeLite } from './place-tex.js';
import { beside } from './stops-rules.js';
import DECKS from './structures-data.json';
import HAND from './structures-hand.json';
import { LINES, HEAD, HALF, SLOPE, CROSSINGS, railTop, railCut, railDist, trainsAt, pointAt, onLines } from './railway-rules.js';

// The main railway lines (Martin, 25 Dec 2026: "ehita välja see raudtee ka kogu meie mapi ulatuses, et raudtee nagu see vall ja kõik oleks ilusti ehitatud, ja pane
// sinna mõni Elroni rong ka liikuma"): the ballast bed with its sleepers, the rails, the bank down to the ground, retaining walls where a street is too near, masts
// and wires, and Elron's trains that run to a plan every player shares. Where everything lies: src/railway-rules.js. .claude/rules/places/railway.md.
// The lines are drawn in squares of 500 m near the car, two meshes and a set of wires each; the trains are the fleet's own models (src/fleet.js), instanced.

// Elron's three-car electric trains, number and name (elron.ee, Elroni rongid), and where a line's trains go
const FLEET = [ [ 'Berta', '1309' ], [ 'Kedder', '1310' ], [ 'Riesenberg', '1311' ], [ 'Koit', '1316' ], [ 'Hämarik', '1319' ], [ 'Päike', '1321' ], [ 'Tulihobune', '1323' ], [ 'Apelsin', '1324' ], [ 'Pikne', '1326' ], [ 'Elektra', '1327' ], [ 'Kõu', '1329' ], [ 'Amandus', '1330' ] ];
const TO = { ei: 'Tallinn', wi: 'Tallinn', wo: 'Paldiski', wk: 'Keila', eo: 'Aegviidu' };
export const trainName = id => FLEET[ Math.abs( id * 7 + ( id >> 4 ) ) % FLEET.length ];
const SQ = 500, SEE = 760, KEEP = 1000, MAST = 5; // MAST: a mast every so many points (62 m)
const BALLAST = [ 0.33, 0.31, 0.285 ], EARTH = [ 0.27, 0.25, 0.15 ], GRASS = [ 0.2, 0.225, 0.06 ], STEEL = [ 0.36, 0.35, 0.34 ], CONC = [ 0.5, 0.49, 0.46 ], ZINC = [ 0.42, 0.44, 0.46 ];

// one tile of track, 3.6 m across (u) and 2.6 m along (v): four concrete sleepers in grey ballast
export const BAKE = import.meta.env.DEV ? () => ( { 'rail/bed': paintBed } ) : null;
function paintBed() {

	const c = document.createElement( 'canvas' ); c.width = 256; c.height = 192; const g = c.getContext( '2d' ); let s = 7; const r = () => ( s = s * 16807 % 2147483647 ) / 2147483647;
	g.fillStyle = '#7b756c'; g.fillRect( 0, 0, 256, 192 );
	const stones = ( n, a ) => { for ( let i = 0; i < n; i ++ ) { const x = r() * 256, y = r() * 192, w = 1.6 + r() * 2.6, l = 78 + r() * 85 | 0; g.fillStyle = `rgba(${ l },${ l * 0.96 | 0 },${ l * 0.89 | 0 },${ a })`; for ( const dy of [ - 192, 0, 192 ] ) for ( const dx of [ - 256, 0, 256 ] ) { g.beginPath(); g.ellipse( x + dx, y + dy, w, w * 0.7, r() * 3, 0, 7 ); g.fill(); } } };
	stones( 2600, 0.8 );
	for ( let k = 0; k < 4; k ++ ) { const y = k * 48 + 15; g.fillStyle = 'rgba(30,27,24,.55)'; g.fillRect( 31, y - 1, 194, 21 ); g.fillStyle = '#b3aea4'; g.fillRect( 32, y, 192, 18 ); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect( 32, y, 192, 3 ); g.fillStyle = '#4a4541'; for ( const x of [ 72, 184 ] ) { g.fillRect( x - 11, y + 3, 6, 12 ); g.fillRect( x + 5, y + 3, 6, 12 ); } }
	// rust along the rails, stones thrown over the sleepers' ends
	for ( const x of [ 72, 184 ] ) { const q = g.createLinearGradient( x - 14, 0, x + 14, 0 ); q.addColorStop( 0, 'rgba(92,58,34,0)' ); q.addColorStop( 0.5, 'rgba(92,58,34,.5)' ); q.addColorStop( 1, 'rgba(92,58,34,0)' ); g.fillStyle = q; g.fillRect( x - 14, 0, 28, 192 ); }
	stones( 150, 0.75 );
	return c;

}

export class Railway {

	constructor( world, scene, fleet ) {

		this.world = world; this.scene = scene; this.fleet = fleet; this.sq = null; this.t = 0; this.cars = []; this.sound = null; this.audio = null; this.hornAt = 0;
		this.group = staggerAdds( new THREE.Group() ); scene.add( this.group );
		this.solid = new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide } );
		this.bed = new THREE.MeshLambertMaterial( { color: 0x9a948a } );
		this.wire = new THREE.LineBasicMaterial( { color: 0x23272b, transparent: true, opacity: 0.75 } );
		if ( import.meta.env.DEV ) bakeCheck( 'rail/bed', paintBed );
		if ( import.meta.env.DEV ) import( './railway-rules.js' ).then( m => { this.R = m; } ); // (scripts/rail/drive.py)
		this.list = []; this.tags = new Map();
		this.hook();

	}

	hook() {

		const W = this.world, ground = W.ground.bind( W ), surface = W.surface.bind( W ), closest = W.closest.bind( W ), tmp = new THREE.Vector3(), me = this;
		// the car drives on the bank: what is higher, the ground or the bed, unless the car is under it
		const vis = W.visGround.bind( W ); W.visGround = ( x, z ) => { const y = vis( x, z ), c = railCut( x, z ); return c !== null && c < y ? c : y; };
		W.ground = ( x, z, yRef ) => { let y = ground( x, z, yRef ); const a = railTop( x, z, yRef ); if ( y !== null && W.roads && ! W.roads.surface( x, z ) ) { const c = railCut( x, z ); if ( c !== null && y > c && W.roads.driveY( x, z, yRef ) === null ) y = c; } return a !== null && ! ( yRef < a - 1.5 ) && ( y === null || y < a ) ? a : y; };
		W.surface = ( x, z ) => { const s = surface( x, z ); return ! s && railDist( x, z, 2.4 ) < 2.4 ? 3 : s; };
		W.closest = ( p, maxD, target ) => { // a train is solid, and so is a mast

			let best = closest( p, maxD, target );
			for ( const c of me.cars ) {

				const dx = p.x - c.x, dz = p.z - c.z; if ( Math.abs( dx ) > 26 || Math.abs( dz ) > 26 ) continue;
				const lx = dx * c.ux + dz * c.uz, lz = dz * c.ux - dx * c.uz, qx = Math.max( - c.h, Math.min( c.h, lx ) ), qz = Math.max( - 1.75, Math.min( 1.75, lz ) ), qy = Math.max( c.y + 0.35, Math.min( c.y + 4.1, p.y ) ), d = Math.hypot( lx - qx, lz - qz, p.y - qy );
				if ( d >= ( best ? best.distance : maxD ) ) continue;
				tmp.set( c.x + qx * c.ux - qz * c.uz, qy, c.z + qx * c.uz + qz * c.ux ); best = { point: tmp.clone(), distance: d }; if ( target ) target.copy( tmp );

			}
			const M = me.sq && me.sq.get( Math.floor( p.x / SQ ) + ',' + Math.floor( p.z / SQ ) );
			if ( M && M.masts ) for ( let i = 0; i < M.masts.length; i += 3 ) { const dx = p.x - M.masts[ i ], dz = p.z - M.masts[ i + 2 ], l = Math.hypot( dx, dz ), d = l - 0.17; if ( d < 0 || d >= ( best ? best.distance : maxD ) || p.y > M.masts[ i + 1 ] + 8 || p.y < M.masts[ i + 1 ] - 3 ) continue; tmp.set( p.x - dx / l * d, p.y, p.z - dz / l * d ); best = { point: tmp.clone(), distance: d }; if ( target ) target.copy( tmp ); }
			return best;

		};

	}

	index() { // which stretches of which line lie in which square

		this.sq = new Map();
		for ( const L of LINES ) for ( let i = 0; i + 1 < L.n; i ++ ) {

			if ( L.f[ i ] & 1 && L.f[ i + 1 ] & 1 || L.id === 'wk' && L.f[ i ] & 1 ) continue;
			const X = Math.floor( ( L.P[ i * 2 ] + L.P[ i * 2 + 2 ] ) / 2 / SQ ), Z = Math.floor( ( L.P[ i * 2 + 1 ] + L.P[ i * 2 + 3 ] ) / 2 / SQ ), k = X + ',' + Z;
			let q = this.sq.get( k ); if ( ! q ) this.sq.set( k, q = { x: ( X + 0.5 ) * SQ, z: ( Z + 0.5 ) * SQ, runs: [], state: 0, group: null, masts: null } );
			const r = q.runs[ q.runs.length - 1 ]; if ( r && r.L === L && r.b === i ) r.b = i + 1; else q.runs.push( { L, a: i, b: i + 1 } );

		}

	}

	async build( q ) {

		q.state = 1;
		if ( ! this.bed.map && ! this.noTex ) { this.noTex = true; const t = await placeTex( 'rail/bed', { tile: true, repeat: true } ); if ( t ) { this.bed.map = t; this.bed.color.set( 0xffffff ); this.bed.needsUpdate = true; } }
		const keys = new Map(), W = this.world; for ( const dx of [ - 270, 0, 270 ] ) for ( const dz of [ - 270, 0, 270 ] ) { const k = W.tileKey( q.x + dx + 542000, 6589000 - q.z - dz ); keys.set( k.join(), k ); }
		await Promise.all( [ ...keys.values() ].map( k => W.loadTerrain( ...k ) ) );
		const B = { p: [], u: [], n: [], i: [] }, S = { p: [], c: [], i: [] }, wires = [], masts = [];
		for ( const r of q.runs ) for ( let a = r.a; a < r.b; a += 12 ) await idleStep( 'railway', () => this.piece( r.L, a, Math.min( r.b, a + 12 ), B, S, wires, masts ) );
		if ( q.state !== 1 ) return;
		await idleStep( 'railway', () => {

			const g = q.group = new THREE.Group();
			const b = new THREE.BufferGeometry(); b.setAttribute( 'position', new THREE.Float32BufferAttribute( B.p, 3 ) ); b.setAttribute( 'normal', new THREE.Float32BufferAttribute( B.n, 3 ) ); b.setAttribute( 'uv', new THREE.Float32BufferAttribute( B.u, 2 ) ); b.setIndex( B.i );
			const s = new THREE.BufferGeometry(); s.setAttribute( 'position', new THREE.Float32BufferAttribute( S.p, 3 ) ); s.setAttribute( 'color', new THREE.Float32BufferAttribute( S.c, 3 ) ); s.setIndex( S.i ); s.computeVertexNormals();
			for ( const m of [ new THREE.Mesh( b, this.bed ), new THREE.Mesh( s, this.solid ) ] ) { m.receiveShadow = true; m.castShadow = false; m.userData.sh = 1; m.matrixAutoUpdate = false; g.add( m ); }
			if ( wires.length ) { const l = new THREE.BufferGeometry(); l.setAttribute( 'position', new THREE.Float32BufferAttribute( wires, 3 ) ); q.wires = new THREE.LineSegments( l, this.wire ); q.wires.matrixAutoUpdate = false; g.add( q.wires ); }
			q.masts = masts; q.state = 2; this.group.add( g );

		} );

	}

	// how aslant the deck's end lies where the line comes to a bridge: metres along the way for each metre to the right of it. The bank's last row lies along that end, not square to the track
	slant( x, z, tx, tz ) {

		let best = 7, k = 0;
		for ( const set of [ DECKS.b, HAND.b || HAND ] ) for ( const b of set ) {

			const O = b.o; if ( ! O || ! b.r || ! b.r.length || Math.abs( O[ 0 ][ 0 ] - x ) > 400 || Math.abs( O[ 0 ][ 1 ] - z ) > 400 ) continue;
			for ( let i = 0; i < O.length; i ++ ) {

				const a = O[ i ], c = O[ ( i + 1 ) % O.length ], ex = c[ 0 ] - a[ 0 ], ez = c[ 1 ] - a[ 1 ], den = tx * ez - tz * ex; if ( Math.abs( den ) < 1e-6 ) continue;
				const u = ( ( a[ 0 ] - x ) * ez - ( a[ 1 ] - z ) * ex ) / den, w = ( ( a[ 0 ] - x ) * tz - ( a[ 1 ] - z ) * tx ) / den; if ( w < - 0.02 || w > 1.02 || Math.abs( u ) >= best ) continue;
				best = Math.abs( u ); k = ( ex * tx + ez * tz ) / ( - ex * tz + ez * tx );

			}

		}
		return Math.max( - 1.7, Math.min( 1.7, k ) );

	}

	// points a .. b of a line into the bed's and the bank's buffers
	piece( L, a, b, B, S, wires, masts ) {

		const W = this.world, P = L.P, N = b - a + 1, hg = L.g / 2 + 0.036, rows = [], at = i => [ P[ i * 2 ], P[ i * 2 + 1 ] ];
		const v = ( x, y, z, c ) => { S.p.push( x, y, z ); S.c.push( ...c ); return S.p.length / 3 - 1; }, quad = ( p, q, r, s ) => S.i.push( p, q, r, p, r, s );
		for ( let i = a; i <= b; i ++ ) {

			const [ x, z ] = at( i ), p = at( Math.max( 0, i - 1 ) ), n = at( Math.min( L.n - 1, i + 1 ) ), l = Math.hypot( n[ 0 ] - p[ 0 ], n[ 1 ] - p[ 1 ] ), tx = ( n[ 0 ] - p[ 0 ] ) / l, tz = ( n[ 1 ] - p[ 1 ] ) / l, nx = - tz, nz = tx; // nx, nz: to the right of the way
			const deck = L.f[ i ] & 2, y = L.y[ i ], top = y - HEAD + ( deck ? 0.04 : 0 ), V = L.S[ i ] / 2.6, R = { x, z, y, nx, nz, tx, tz, deck, k: B.p.length / 3, e: [] };
			const fore = ! deck && i + 1 < L.n && L.f[ i + 1 ] & 2 ? 1 : ! deck && i > 0 && L.f[ i - 1 ] & 2 ? - 1 : 0, sl = fore ? this.slant( x, z, tx, tz ) : 0; R.fore = fore;
			const at2 = o => { const d = fore ? Math.max( - 9, Math.min( 9, Math.max( - 5, Math.min( 5, o ) ) * sl ) ) + fore * 0.12 : 0; return [ x + nx * o + tx * d, z + nz * o + tz * d ]; }; // (o to the right)
			for ( const s of [ - 1, 1 ] ) { const [ px, pz ] = at2( s * HALF ); B.p.push( px, top, pz ); B.n.push( 0, 1, 0 ); B.u.push( 0.5 + s * 0.5, V ); }
			// each side: the shoulder's foot, then the bank to the ground, half way to the next track, or a wall at a street's edge
			for ( const s of [ - 1, 1 ] ) {

				const lim = L.side[ i * 2 + ( s < 0 ? 0 : 1 ) ], q = o => at2( s * o ), e = [];
				const on = ( o, yy, c ) => { const [ px, pz ] = q( o ); e.push( v( px, yy, pz, c ) ); };
				on( HALF, top, BALLAST );
				if ( deck ) for ( let k = 0; k < 4; k ++ ) on( HALF, top, BALLAST );
				else if ( lim < 0 ) { const m = Math.max( HALF + 0.05, - lim ), d = top - Math.min( 0.4, ( m - HALF ) * SLOPE ); for ( const w of [ 0.6, 0.7 ] ) on( HALF + ( m - HALF ) * w, top - Math.min( 0.4, ( m - HALF ) * w * SLOPE ), BALLAST ); on( m, d, BALLAST ); on( m, d - 0.3, BALLAST ); }
				else {

					let o = HALF, g = 0; const max = Math.min( 17, lim ); for ( ; o < max; o = Math.min( max, o + 1.1 ) ) { g = W.heightSmooth( ...q( o ) ); if ( top - ( o - HALF ) * SLOPE < g + 0.02 || o >= max ) break; }
					const f = Math.min( max, o + 0.5 ), foot = top - ( f - HALF ) * SLOPE, h1 = Math.min( 0.55, ( f - HALF ) * SLOPE * 0.6 ), tall = top - foot > 1.1, wall = lim < 17 && f >= lim - 0.01 && foot > g + 0.15;
					const h2 = tall ? h1 + 0.12 : h1; on( HALF + h1 / SLOPE, top - h1, BALLAST ); on( HALF + h2 / SLOPE, top - h2, tall ? GRASS : BALLAST ); on( f, foot, wall ? EARTH : tall ? GRASS : EARTH ); on( f, wall ? g - 0.6 : foot - 0.35, wall ? CONC : tall ? GRASS : EARTH );

				}
				R.e.push( e );

			}
			rows.push( R );

		}
		// where the bank ends at a bridge: a wing wall along the deck's end, from the bank's surface down into the ground on either side of it
		for ( const r of rows ) if ( r.fore ) for ( let s = 0; s < 2; s ++ ) {

			const e = r.e[ s ], C = [ [ r.x + r.tx * r.fore * 0.12, S.p[ e[ 0 ] * 3 + 1 ], r.z + r.tz * r.fore * 0.12 ], ...[ 0, 1, 2, 3 ].map( k => S.p.slice( e[ k ] * 3, e[ k ] * 3 + 3 ) ) ];
			let last = null; for ( const c of C ) { let g = c[ 1 ]; for ( const d of [ - 1, 0.5, 2, 4 ] ) g = Math.min( g, W.heightSmooth( c[ 0 ] + r.tx * r.fore * d, c[ 2 ] + r.tz * r.fore * d ) ); const t = [ v( ...c, CONC ), v( c[ 0 ], g - 1.2, c[ 2 ], CONC ) ]; if ( last ) quad( last[ 0 ], last[ 1 ], t[ 1 ], t[ 0 ] ); last = t; }

		}
		for ( let j = 0; j + 1 < N; j ++ ) {

			const p = rows[ j ], q = rows[ j + 1 ]; 			B.i.push( p.k, p.k + 1, q.k + 1, p.k, q.k + 1, q.k );
			for ( const s of [ 0, 1 ] ) for ( let m = 0; m < 4; m ++ ) { const A = p.e[ s ], C = q.e[ s ]; if ( s ) quad( A[ m ], A[ m + 1 ], C[ m + 1 ], C[ m ] ); else quad( A[ m ], C[ m ], C[ m + 1 ], A[ m + 1 ] ); }
			for ( const s of [ - 1, 1 ] ) { // a rail: its head and both sides

				const c = [ [ - 0.036, - HEAD ], [ - 0.036, 0 ], [ 0.036, 0 ], [ 0.036, - HEAD ] ], E = [ p, q ].map( r => c.map( ( [ o, h ] ) => v( r.x + r.nx * ( s * hg + o ), r.y + h, r.z + r.nz * ( s * hg + o ), h ? [ 0.2, 0.13, 0.09 ] : STEEL ) ) );
				for ( let m = 0; m < 3; m ++ ) quad( E[ 0 ][ m ], E[ 1 ][ m ], E[ 1 ][ m + 1 ], E[ 0 ][ m + 1 ] );

			}

		}
		if ( L.rb || L.id === 'wk' || L.e === 0 ) return; // (Rail Baltica's wires are not up yet; the freight lines have none)
		// masts on the free side, a bracket over the track, the contact wire and the one that carries it
		const none = i => { const [ x, z ] = at( i ); return x > 3180 && x < 3470 && z > 1400 && z < 1482 || x > - 700 && x < - 100 && z > - 520 && z < 40; }; // (under the terminal's roof; Balti jaam has its own, src/platforms.js)
		for ( let i = a; i < b; i ++ ) if ( i % MAST === 0 && ! none( i ) ) {

			const r = rows[ i - a ], s1 = L.side[ i * 2 + 1 ] < 0 ? - 1 : 1, s = beside( L.id, L.S[ i ], s1 ) ? - s1 : s1, lim = L.side[ i * 2 + ( s < 0 ? 0 : 1 ) ], j = i + MAST, box = ( x0, y0, z0, x1, y1, z1, w ) => { const d = new THREE.Vector3( x1 - x0, y1 - y0, z1 - z0 ), e = Math.abs( d.y ) > 0.8 * d.length() ? new THREE.Vector3( 1, 0, 0 ) : new THREE.Vector3( 0, 1, 0 ), m = new THREE.Vector3().crossVectors( d, e ).setLength( w ), n = new THREE.Vector3().crossVectors( d, m ).setLength( w ), K = [ [ x0, y0, z0 ], [ x1, y1, z1 ] ].map( o => [ [ 1, 1 ], [ - 1, 1 ], [ - 1, - 1 ], [ 1, - 1 ] ].map( ( [ g, h ] ) => v( o[ 0 ] + m.x * g + n.x * h, o[ 1 ] + m.y * g + n.y * h, o[ 2 ] + m.z * g + n.z * h, ZINC ) ) ); for ( let k = 0; k < 4; k ++ ) quad( K[ 0 ][ k ], K[ 0 ][ ( k + 1 ) % 4 ], K[ 1 ][ ( k + 1 ) % 4 ], K[ 1 ][ k ] ); };
			if ( ! r.deck && ! ( L.f[ i ] & 4 ) && ( lim > 3 || lim < - 5.6 ) && ! beside( L.id, L.S[ i ], s ) ) { // (no mast on a platform)

				const o = 3.05 * s, mx = r.x + r.nx * o, mz = r.z + r.nz * o, g = r.y - 1.6; masts.push( mx, g, mz );
				box( mx, g, mz, mx, r.y + 7.6, mz, 0.12 ); box( mx, r.y + 7.0, mz, r.x, r.y + 6.9, r.z, 0.035 ); box( mx, r.y + 5.9, mz, r.x, r.y + 6.9, r.z, 0.03 ); box( mx, r.y + 5.9, mz, r.x - r.nx * 0.2 * s, r.y + 5.65, r.z - r.nz * 0.2 * s, 0.025 );

			}
			if ( j < L.n ) for ( let k = i; k < j; k ++ ) { const [ x0, z0 ] = at( k ), [ x1, z1 ] = at( k + 1 ), sag = u => 5.65 + 1.25 * ( 1 - 3.2 * u * ( 1 - u ) ), u = ( k - i ) / MAST, w = ( k + 1 - i ) / MAST, y0 = L.y[ k ], y1 = L.y[ k + 1 ]; wires.push( x0, y0 + 5.62, z0, x1, y1 + 5.62, z1, x0, y0 + sag( u ), z0, x1, y1 + sag( w ), z1, x1, y1 + 5.62, z1, x1, y1 + sag( w ), z1 ); }

		}

	}

	// ---------- the trains ----------
	models() { // the fleet's three-car train: cab, middle, cab, each as its full and its light model

		if ( this.im || this.asked ) return; this.asked = true;
		this.fleet.ready( () => {

			const g = this.trains = new THREE.Group(), im = {}; for ( const k of [ 'elron_cab', 'elron_mid' ] ) for ( const l of [ 'hi', 'lo' ] ) { const [ geo, mat ] = this.fleet.geo( k + '_' + l ), m = im[ k + l ] = new THREE.InstancedMesh( geo, mat, 16 ); m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.userData.sh = 1; m.instanceMatrix.setUsage( THREE.DynamicDrawUsage ); g.add( m ); }
			g.matrixAutoUpdate = false; staggerAdds( g ); this.scene.add( g ); this.im = im;

		} );

	}

	// a near train's name, number and destination: one small mesh, the same for both of its cabs
	tag( c, m ) {

		if ( c.d > 95 ) return; const key = c.id + TO[ c.L.id ]; let t = this.tags.get( key );
		if ( ! t ) { if ( this.tags.size > 3 || this.tagging ) return; this.tagging = true; idleStep( 'railway', () => { const [ name, n ] = trainName( c.id ), I = new THREE.Matrix4(), a = this.fleet.boardMesh( trainBoards( name, n, TO[ c.L.id ] || 'Elron' ).map( b => ( { M: I, b } ) ) ), b = new THREE.Mesh( a.geometry, a.material ); for ( const o of [ a, b ] ) { o.matrixAutoUpdate = false; o.frustumCulled = false; o.visible = false; o.userData = { sh: 1, on: false }; this.trains.add( o ); } this.tags.set( key, { m: [ a, b ], geo: a.geometry, mat: a.material, idle: 0 } ); this.tagging = false; } ); return; }
		const o = t.m[ c.f > 0 ? 0 : 1 ]; o.matrix.copy( m ); o.matrixWorld.copy( m ); o.userData.on = true; t.idle = 0;

	}

	run( dt, x, z, now, vehicle ) {

		const C = this.cars; C.length = 0; let best = 1e9, bv = 0, bx = 0, bz = 0, bs = 0, bL = null;
		const A = [ 0, 0, 0 ], B = [ 0, 0, 0 ], m = this._m || ( this._m = new THREE.Matrix4() );
		const T = this.list; T.length = 0;
		const each = ( id, L, s, v ) => {

			pointAt( L, s, A ); const d = Math.hypot( A[ 0 ] - x, A[ 2 ] - z ); if ( d > 1250 ) return;
			T.push( { id, L, s, v, d, x: A[ 0 ], y: A[ 1 ], z: A[ 2 ] } );
			if ( d < best ) { best = d; bv = v; bx = A[ 0 ]; bz = A[ 2 ]; bs = s; bL = L; }
			// each car stands on two bogies: the middle one 18.6 m long, the cabs 21.2 m
			for ( const [ o, h, k, f ] of [ [ 0, 9.3, 'mid', 1 ], [ 19.9, 10.6, 'cab', 1 ], [ - 19.9, 10.6, 'cab', - 1 ] ] ) {

				pointAt( L, s + o + 6.6, A ); pointAt( L, s + o - 6.6, B ); const ux = A[ 0 ] - B[ 0 ], uy = A[ 1 ] - B[ 1 ], uz = A[ 2 ] - B[ 2 ], l = Math.hypot( ux, uz );
				C.push( { id, L, x: ( A[ 0 ] + B[ 0 ] ) / 2, y: ( A[ 1 ] + B[ 1 ] ) / 2, z: ( A[ 2 ] + B[ 2 ] ) / 2, ux: ux / l, uz: uz / l, up: uy / l, h, k, f, v, d: Math.hypot( ( A[ 0 ] + B[ 0 ] ) / 2 - x, ( A[ 2 ] + B[ 2 ] ) / 2 - z ) } );

			}

		};
		if ( ! this.race || ! this.race( each ) ) trainsAt( now, each ); // (a challenge's own train: src/railrace.js)
		if ( C.length ) this.models();
		if ( this.im ) {

			for ( const k in this.im ) this.im[ k ].count = 0; for ( const t of this.tags.values() ) for ( const o of t.m ) o.userData.on = false;
			for ( const c of C ) {

				// the model's own axes: x forward, y up; a cab's origin is the train's middle, 19.9 m behind its own
				const I = this.im[ 'elron_' + c.k + ( c.d < ( this.lite ? 70 : 170 ) ? 'hi' : 'lo' ) ]; if ( I.count >= 16 ) continue;
				const q = c.f, ux = c.ux * q, uz = c.uz * q, up = c.up * q, o = c.k === 'cab' ? 19.9 : 0, n = Math.hypot( 1, up );
				m.set( ux / n, - up * ux / n, - uz, c.x - ux * o, up / n, 1 / n, 0, c.y + LIFT - up * o, uz / n, - up * uz / n, ux, c.z - uz * o, 0, 0, 0, 1 );
				I.setMatrixAt( I.count ++, m ); if ( c.k === 'cab' ) this.tag( c, m );

			}
			for ( const [ k, t ] of this.tags ) { for ( const o of t.m ) o.visible = o.userData.on; if ( ! t.m.some( o => o.userData.on ) && ++ t.idle > 600 ) { for ( const o of t.m ) this.trains.remove( o ); t.geo.dispose(); t.mat.map.dispose(); t.mat.dispose(); this.tags.delete( k ); } }
			for ( const k in this.im ) { const I = this.im[ k ]; I.visible = I.count > 0; if ( I.visible ) I.instanceMatrix.needsUpdate = true; }

		}
		// a train does not stop for a car: whoever stands on the rails is thrown aside
		if ( vehicle && dt > 0 ) for ( const c of C ) {

			if ( c.v < 1 || c.d > 16 ) continue;
			const dx = vehicle.pos.x - c.x, dz = vehicle.pos.z - c.z, lx = dx * c.ux + dz * c.uz, lz = dz * c.ux - dx * c.uz;
			if ( Math.abs( lx ) > c.h + 2.3 || Math.abs( lz ) > 2.85 || vehicle.pos.y > c.y + 4.4 || vehicle.pos.y < c.y - 1.5 || this.hitT > 0 ) continue;
			const along = vehicle.vel.x * c.ux + vehicle.vel.z * c.uz, nose = Math.abs( lx ) > c.h - 1.5, s = lz < 0 ? - 1 : 1, dv = c.v - along; if ( ! nose && Math.abs( lz ) > 2.65 || Math.abs( dv ) < 2 ) continue;
			const push = nose ? Math.min( 22, c.v * 0.9 ) : along + Math.sign( dv ) * 3, side = nose ? 5 + c.v * 0.15 : 4;
			vehicle.vel.set( c.ux * push - c.uz * s * side, Math.max( vehicle.vel.y, nose ? 2.6 : 0.6 ), c.uz * push + c.ux * s * side ); vehicle.impact = Math.max( vehicle.impact, nose ? 1 : 0.45 ); vehicle.hitKind = 'wall'; this.hitT = 0.8; this.horn( 1 ); if ( nose && this.on ) this.on( 'trainhit' );

		}
		this.hitT = Math.max( 0, ( this.hitT || 0 ) - dt );
		if ( vehicle && dt > 0 && this.on ) this.tricks( dt, vehicle );
		this.hear( dt, best, bv, bL, bs, x, z );

	}

	// what a driver does with the trains (src/achievements.js): beside one, past one, over the rails before its nose, over its roof, along the rails
	tricks( dt, car ) {

		const M = this.met || ( this.met = new Map() ), p = car.pos, vv = Math.hypot( car.vel.x, car.vel.z ), now = this.tk = ( this.tk || 0 ) + dt;
		for ( const T of this.list ) {

			if ( T.d > 130 ) { M.delete( T.id ); continue; }
			let q = M.get( T.id ); if ( ! q ) M.set( T.id, q = { z: 0, side: 0, close: - 99, over: - 99 } );
			const c = this.cars.find( c => c.id === T.id && c.k === 'mid' ); if ( ! c ) continue;
			const dx = p.x - c.x, dz = p.z - c.z, r = dx * c.ux + dz * c.uz, w = dz * c.ux - dx * c.uz, a = Math.abs( w ), v = ( car.vel.x * c.ux + car.vel.z * c.uz );
			if ( T.v > 8 && a > 2.4 && a < 32 && Math.abs( r ) < 36 && Math.abs( v - T.v ) < T.v * 0.35 ) this.on( 'trainside', vv * dt );
			const zone = a > 60 || T.v < 5 ? 0 : r < - 33 ? - 1 : r > 33 ? 1 : 2; // behind, ahead, beside
			if ( zone === 1 && q.z === - 1 ) this.on( 'trainpass' ); if ( zone !== 2 ) q.z = zone;
			// over the rails in front of it: the car's side of the track changed while the nose was under 2.2 s away
			const s = Math.sign( w ), gap = ( r - 30.5 ) / Math.max( 1, T.v );
			if ( q.side && s !== q.side && T.v > 8 && r > 31 && gap < 2.2 && a < 4 && now - q.close > 8 && ! ( this.hitT > 0 ) ) { q.close = now; q.pend = 0.7; }
			if ( q.pend > 0 ) { q.pend -= dt; if ( this.hitT > 0 ) q.pend = 0; else if ( q.pend <= 0 ) this.on( 'trainclose' ); }
			q.side = s;
			if ( a < 1.6 && Math.abs( r ) < 30 && p.y > c.y + 4.1 && p.y < c.y + 14 && car.onGround === false && now - q.over > 5 ) { q.over = now; this.on( 'trainover' ); }

		}
		if ( vv > 3 && car.onGround !== false ) { let on = false; onLines( p.x, p.z, 0.8, ( L, i, t, o, y ) => { if ( Math.abs( p.y - y ) < 2 ) { const ux = L.P[ i * 2 + 2 ] - L.P[ i * 2 ], uz = L.P[ i * 2 + 3 ] - L.P[ i * 2 + 1 ]; if ( Math.abs( car.vel.x * ux + car.vel.z * uz ) > 0.9 * vv * Math.hypot( ux, uz ) ) on = true; } } ); if ( on ) this.on( 'raildrive', vv * dt ); }

	}

	// the rolling: a low roar and the hum of its motors, louder as it comes; two notes before a level crossing within 350 m of the player
	hear( dt, d, v, L, s, x, z ) {

		const A = this.audio, c = A && A.ctx, vol = d < 320 && v > 0.5 ? Math.pow( 1 - d / 320, 2 ) * Math.min( 1, v / 18 ) : 0;
		if ( ! c || c.state !== 'running' ) return;
		if ( ! this.sound && vol > 0.002 ) {

			const b = c.createBuffer( 1, c.sampleRate * 2, c.sampleRate ), q = b.getChannelData( 0 ); let l = 0; for ( let i = 0; i < q.length; i ++ ) { l = l * 0.96 + ( Math.random() * 2 - 1 ) * 0.2; q[ i ] = l; }
			const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), h = c.createGain(); n.buffer = b; n.loop = true; f.type = 'lowpass'; f.frequency.value = 700; o.type = 'triangle'; o.frequency.value = 120; h.gain.value = 0.05; g.gain.value = 0;
			n.connect( f ).connect( g ); o.connect( h ).connect( g ); g.connect( A.master ); n.start(); o.start(); this.sound = { g, f, o };

		}
		if ( this.sound ) { const t = c.currentTime; this.sound.g.gain.setTargetAtTime( vol * 0.55, t, 0.15 ); this.sound.f.frequency.setTargetAtTime( 350 + v * 45, t, 0.2 ); this.sound.o.frequency.setTargetAtTime( 60 + v * 14, t, 0.2 ); }
		this.hornT = Math.max( 0, ( this.hornT || 0 ) - dt );
		if ( L && v > 8 && d < 420 && ! this.hornT ) { const p = pointAt( L, s + TRAIN2 + 150, this._p || ( this._p = [ 0, 0, 0 ] ) ); for ( const q of CROSSINGS ) if ( Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 2 ] ) < 14 ) { this.horn( Math.max( 0.15, 1 - d / 420 ) ); break; } }

	}

	horn( vol ) {

		const A = this.audio, c = A && A.ctx; if ( ! c || c.state !== 'running' ) return; this.hornT = 9;
		const t = c.currentTime, g = c.createGain(); g.gain.setValueAtTime( 0, t ); g.gain.linearRampToValueAtTime( 0.12 * vol, t + 0.05 ); g.gain.setValueAtTime( 0.12 * vol, t + 1.15 ); g.gain.linearRampToValueAtTime( 0.0001, t + 1.35 );
		for ( const [ f, a, b ] of [ [ 370, 0, 0.6 ], [ 466, 0, 0.6 ], [ 311, 0.6, 1.35 ], [ 392, 0.6, 1.35 ] ] ) { const o = c.createOscillator(), h = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; h.gain.value = 0.35; o.connect( h ).connect( g ); o.start( t + a ); o.stop( t + b ); }
		g.connect( A.master );

	}

	update( dt, x, z, vehicle, quiet ) {

		if ( ! LINES.length ) return;
		if ( ! this.sq ) this.index();
		if ( -- this.t <= 0 ) {

			this.t = 12; const lite = this.lite = placeLite(); let near = null, nd = SEE;
			for ( const q of this.sq.values() ) {

				const d = Math.max( Math.abs( x - q.x ), Math.abs( z - q.z ) ) - SQ / 2;
				if ( q.state === 0 && d < nd ) { nd = d; near = q; }
				if ( q.group ) { q.group.visible = d < SEE; if ( q.wires ) q.wires.visible = d < ( lite ? 60 : 260 ); if ( d > KEEP ) { this.group.remove( q.group ); q.group.traverse( o => o.geometry && o.geometry.dispose() ); q.group = q.wires = q.masts = null; q.state = 0; } }

			}
			if ( near && ! this.busy ) { this.busy = true; this.build( near ).catch( e => { console.warn( 'railway', e ); near.state = 0; } ).finally( () => { this.busy = false; } ); }

		}
		this.run( dt, x, z, ( this.clock ? this.clock() : Date.now() / 1000 ), quiet ? null : vehicle );

	}

}
const TRAIN2 = 30.5, LIFT = - 0.03; // (the fleet's models stand with their wheels a hair in the rail)
