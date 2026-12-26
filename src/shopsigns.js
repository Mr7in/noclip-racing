import { inMarket } from './nomme-turg-rules.js';
import * as THREE from 'three';
import { nextIdle } from './idle.js';
import { stagger } from './reveal.js';
import { WORKSHOPS } from './workshops.js';
import { onFacade } from './malls.js';
import MARKS from './landmarks-data.json';

// a landmark whose fronts carry their own names ( `named`: Nautica, the terminals ): is the point within 1.5 m of its outline?
const NAMED = MARKS.filter( d => d.named );
const onNamed = ( x, z ) => NAMED.some( d => Math.hypot( x - d.x, z - d.z ) < d.r + 10 && d.cut.some( P => { for ( let i = 0, j = P.length - 2; i < P.length; j = i, i += 2 ) { const ax = P[ j ], az = P[ j + 1 ], dx = P[ i ] - ax, dz = P[ i + 1 ] - az, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ); if ( Math.hypot( ax + dx * t - x, az + dz * t - z ) < 1.5 ) return true; } return false; } ) );

// Shop signs (Dec 2026): a name board over the front of every named shop, cafe, restaurant, pharmacy, bank... that
// OpenStreetMap knows (public/shopsigns.json, scripts/street/build-shopsigns.py). The file says which shop and from which
// street it is seen; here a ray is cast from that street point at the real building 3 m up and the board hangs on the wall
// it hits, 0.55 m out (the photo facades are drawn 0.45 m towards the eye). Boards are plain lettering in the chain's colours
// (never a logo), one texture and one mesh per 200 m cell, built near the car and dropped far away.

const CELL = 200, BUILD_R = 260, DROP_R = 420, ROW = 64, MAXN = 64;
const HGT = 0.75, GAP = 0.2, MINLEN = 1.5; // a board's height, the gap between two on one wall, the shortest a board is squeezed to
// [ board, letters, line ] per style; 0 = a plain dark board. Chains as on their own fronts (colours only, plain type).
export const STYLES = [
	[ '#1d2024', '#f2f2ee', null ], // 0 default
	[ '#e1251b', '#ffffff', null ], // 1 Rimi
	[ '#ffffff', '#e30613', '#e30613' ], // 2 Selver
	[ '#0055a5', '#ffffff', null ], // 3 Coop / Konsum
	[ '#ffffff', '#d4202f', '#d4202f' ], // 4 Maxima
	[ '#ffffff', '#0d4c9b', '#0d4c9b' ], // 5 Prisma
	[ '#0050aa', '#fff000', null ], // 6 Lidl
	[ '#00843d', '#ffffff', null ], // 7 Apotheka
	[ '#00a19a', '#ffffff', null ], // 8 Benu
	[ '#e4002b', '#ffffff', null ], // 9 Südameapteek / Euroapteek
	[ '#ff7200', '#ffffff', null ], // 10 Swedbank
	[ '#ffffff', '#41a62a', '#41a62a' ], // 11 SEB
	[ '#111111', '#ffffff', null ], // 12 LHV
	[ '#e2001a', '#ffffff', null ], // 13 Hesburger / KFC
	[ '#da291c', '#ffc72c', null ], // 14 McDonald's
	[ '#ffd200', '#1b3a8c', null ], // 15 R-Kiosk / kiosk
	[ '#ff6600', '#ffffff', null ], // 16 Omniva
	[ '#e2231a', '#ffffff', '#ff8200' ], // 17 Circle K
	[ '#111111', '#ffffff', '#ffffff' ], // 18 Rademar
	[ '#fdd000', '#111111', null ], // 19 Apollo
	[ '#111111', '#ffffff', null ], // 20 Kaubamaja
	[ '#c8102e', '#ffffff', null ], // 21 pizza
	[ '#f5ebdc', '#d62300', '#d62300' ], // 22 Burger King
	[ '#0d2240', '#ffffff', null ], // 23 Pepco
	[ '#16457b', '#ffffff', null ], // 24 JYSK
	[ '#1f3f9b', '#ffffff', null ], // 25 Euronics
	[ '#990ae3', '#ffffff', null ], // 26 Telia
	[ '#00a3e0', '#ffffff', null ], // 27 Elisa
	[ '#000000', '#ffffff', null ], // 28 Tele2
	[ '#ffd200', '#111111', '#e30613' ], // 29 Olerex
	[ '#5bb6e8', '#ffffff', null ], // 30 Alexela
	[ '#2e8b57', '#ffffff', '#ffffff' ], // 31 pharmacy
	[ '#1b3a5c', '#ffffff', null ], // 32 bank
	[ '#5a3a28', '#f7e7cf', null ], // 33 cafe / bakery
	[ '#2a2a2e', '#e8c27a', '#e8c27a' ], // 34 restaurant
	[ '#3b1f2b', '#ffd36b', null ], // 35 bar / pub
	[ '#d7261e', '#ffffff', null ], // 36 fast food
	[ '#1e6b34', '#ffffff', null ], // 37 grocery
	[ '#f2f2ee', '#1d2024', '#1d2024' ], // 38 clothes / shoes
	[ '#efe2e6', '#6b2a45', null ], // 39 hairdresser / beauty
	[ '#24446b', '#ffffff', '#f2c200' ], // 40 car repair
	[ '#ffffff', '#3d7a2e', '#3d7a2e' ], // 41 florist
];

import { gateST } from './evm-rules.js';
export class ShopSigns {

	constructor( world, scene ) {

		this.world = world; this.scene = scene; this.cells = new Map(); this.busy = false; this.t = 0;
		this.stats = { boards: 0, overlaps: 0, shortened: 0, raised: 0, left: 0 }; // counted as cells are built (__game.shopSigns.stats)
		this.group = new THREE.Group(); this.group.name = 'shopsigns'; scene.add( this.group );
		fetch( './shopsigns.json' ).then( r => r.ok ? r.json() : [] ).then( d => {

			d = d.filter( s => ! WORKSHOPS.some( w => Math.hypot( s[ 0 ] - w.x, s[ 1 ] - w.z ) < 8 ) && ! inMarket( s[ 0 ], s[ 1 ], 8 ) ); // Nõmme turg has its own plain boards (nomme-turg.js); a workshop's door carries its own board (workshops.js)
			d = d.filter( s => { if ( Math.abs( s[ 0 ] + 5780 ) > 60 ) return true; const [ a, b ] = gateST( s[ 0 ], s[ 1 ] ); return ! ( a > - 25 && a < 30 && b > - 14 && b < 6 ); } ); // the Open Air Museum's gate has its own letters (scripts/landmarks/evm.py)

			for ( const s of d ) { const k = Math.floor( s[ 0 ] / CELL ) + '_' + Math.floor( s[ 1 ] / CELL ); let c = this.cells.get( k ); if ( ! c ) this.cells.set( k, c = { k, x: ( Math.floor( s[ 0 ] / CELL ) + 0.5 ) * CELL, z: ( Math.floor( s[ 1 ] / CELL ) + 0.5 ) * CELL, list: [], mesh: null, tries: 0, next: 0 } ); c.list.push( s ); }

		} ).catch( () => {} );

	}

	update( dt, x, z ) {

		this.t += dt;
		if ( this.t < 0.4 ) return;
		this.t = 0;
		let best = null, bd = BUILD_R;
		const now = performance.now();
		for ( const c of this.cells.values() ) {

			const d = Math.hypot( c.x - x, c.z - z );
			if ( c.mesh && d > DROP_R ) { this.drop( c ); continue; }
			if ( ! c.mesh && ! c.done && d < bd && now >= c.next ) { bd = d; best = c; }

		}

		// built after a drawn frame (idle.js), not inside it: a cell is up to a few dozen rays and a canvas atlas
		if ( best && ! this.busy ) { this.busy = true; nextIdle().then( () => { try { if ( ! best.mesh && ! best.done ) this.build( best ); } finally { this.busy = false; } } ); }

	}

	drop( c ) {

		this.group.remove( c.mesh ); c.mesh.geometry.dispose(); c.mesh.material.map.dispose(); c.mesh.material.dispose(); c.mesh = null; c.done = false; c.tries = 0;

	}

	build( c ) {

		const W = this.world, o = new THREE.Vector3(), dir = new THREE.Vector3(), boards = [];
		let miss = 0;
		for ( const s of c.list ) {

			if ( boards.length >= MAXN ) break;
			const [ sx, sz, dx, dz, reach, name, st ] = s;
			const gy = W.ground( sx, sz, W.height( sx, sz ) + 3 );
			dir.set( dx, 0, dz );
			let h = null;
			for ( const up of [ 3.2, 2.4 ] ) { o.set( sx, gy + up, sz ); h = W.raycast( o, dir, reach ); if ( h ) break; }
			if ( ! h ) { miss ++; continue; }
			if ( onFacade( h.point.x, h.point.z, 1.5, name ) || onNamed( h.point.x, h.point.z ) ) continue; // a shopping centre built after its photos: its walls carry only the names the real ones do (mall-law.md)
			// the wall's own facing when it is a wall (not a roof): boards square to the facade, not to the ray
			let nx = - dx, nz = - dz;
			if ( h.face ) { const n = h.face.normal.clone().transformDirection( h.object.matrixWorld ); if ( Math.abs( n.y ) < 0.5 && n.x * - dx + n.z * - dz > 0.3 ) { const l = Math.hypot( n.x, n.z ); nx = n.x / l; nz = n.z / l; } }
			const px = h.point.x + nx * 0.55, pz = h.point.z + nz * 0.55, wy = W.ground( px, pz, gy + 1 );
			boards.push( { x: px, z: pz, y: Math.max( wy, gy ) + 3.3, nx, nz, name, st } );

		}

		// the buildings may not have streamed in yet: try again a little later (a few times), keep what is there
		if ( miss > boards.length && c.tries < 6 ) { c.tries ++; c.next = performance.now() + 2500; if ( ! boards.length ) return; }
		c.done = true;
		if ( ! boards.length ) return;
		// one atlas a cell: a row of 64 px per board, the text fitted to its row
		const cv = document.createElement( 'canvas' ); cv.width = 1024; cv.height = ROW * Math.max( 1, boards.length );
		const g = cv.getContext( '2d' );
		g.font = 'bold 40px Arial, Helvetica, sans-serif';
		for ( const b of boards ) { b.pw = Math.max( 180, Math.min( 960, g.measureText( b.name ).width ) + 64 ); b.len = HGT * b.pw / ROW; }
		// Boards of neighbouring shops on one wall must not lie over each other (Martin, 16 Dec 2026: a long name ran over
		// the next shop's board). Two boards share a wall when they face the same way within a metre of one plane. Where
		// their lengths do not fit side by side with a 20 cm gap both are shortened (the name is squeezed into what is
		// left, never under 1.5 m); where even that does not fit (two shops behind one door) the second hangs a row higher.
		const S = this.stats;
		S.boards += boards.length;
		for ( let pass = 0; pass < 3; pass ++ ) {

			let moved = 0;
			for ( let i = 0; i < boards.length; i ++ ) for ( let j = i + 1; j < boards.length; j ++ ) {

				const a = boards[ i ], b = boards[ j ];
				if ( a.nx * b.nx + a.nz * b.nz < 0.9 || Math.abs( a.y - b.y ) > HGT ) continue;
				const ex = b.x - a.x, ez = b.z - a.z;
				if ( Math.abs( ex * a.nx + ez * a.nz ) > 1 ) continue;
				const d = Math.abs( ex * a.nz - ez * a.nx ), need = ( a.len + b.len ) / 2 + GAP;
				if ( d >= need ) continue;
				if ( ! pass ) S.overlaps ++;
				moved ++;
				const room = 2 * ( d - GAP );
				if ( room >= 2 * MINLEN ) {

					// each keeps its share of the room, neither under the shortest board
					let la = room * a.len / ( a.len + b.len ), lb = room - la;
					if ( la < MINLEN ) { la = MINLEN; lb = room - la; } else if ( lb < MINLEN ) { lb = MINLEN; la = room - lb; }
					a.len = Math.min( a.len, la ); b.len = Math.min( b.len, lb ); S.shortened ++;

				} else { b.y += HGT + 0.1; S.raised ++; }

			}

			if ( ! moved ) break;

		}
		for ( let i = 0; i < boards.length; i ++ ) for ( let j = i + 1; j < boards.length; j ++ ) { // what is still over another board after that
			const a = boards[ i ], b = boards[ j ], ex = b.x - a.x, ez = b.z - a.z;
			if ( a.nx * b.nx + a.nz * b.nz >= 0.9 && Math.abs( a.y - b.y ) < HGT && Math.abs( ex * a.nx + ez * a.nz ) <= 1 && Math.abs( ex * a.nz - ez * a.nx ) < ( a.len + b.len ) / 2 ) S.left ++;
		}
		const pos = [], uv = [], idx = [];
		boards.forEach( ( b, i ) => {

			const [ bg, fg, line ] = STYLES[ b.st ] || STYLES[ 0 ];
			// (a shortened board keeps the 64 px row: its picture is narrower and the name is squeezed to fit it)
			const pw = Math.max( 96, Math.round( b.len / HGT * ROW ) ), y0 = i * ROW;
			g.fillStyle = bg; g.fillRect( 0, y0, pw, ROW );
			if ( line ) { g.fillStyle = line; g.fillRect( 0, y0 + ROW - 7, pw, 4 ); }
			g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText( b.name, pw / 2, y0 + ROW / 2 + 2, Math.min( 960, pw - 28 ) );
			// the board: 0.75 m high, as long as the name needs (or as the wall has room for)
			const hgt = HGT, len = b.len, sx = b.nz, sz = - b.nx; // along the wall, left to right for someone facing it
			const a = len / 2, n = pos.length / 3;
			pos.push( b.x - sx * a, b.y - hgt / 2, b.z - sz * a, b.x + sx * a, b.y - hgt / 2, b.z + sz * a, b.x + sx * a, b.y + hgt / 2, b.z + sz * a, b.x - sx * a, b.y + hgt / 2, b.z - sz * a );
			const u1 = pw / 1024, v0 = 1 - ( y0 + ROW ) / cv.height, v1 = 1 - y0 / cv.height;
			uv.push( 0, v0, u1, v0, u1, v1, 0, v1 );
			idx.push( n, n + 1, n + 2, n, n + 2, n + 3 );

		} );
		const geo = new THREE.BufferGeometry();
		geo.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) );
		geo.setAttribute( 'uv', new THREE.Float32BufferAttribute( uv, 2 ) );
		geo.setIndex( idx ); geo.computeVertexNormals(); geo.computeBoundingSphere();
		const tex = new THREE.CanvasTexture( cv ); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
		const mat = new THREE.MeshLambertMaterial( { map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.28, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 4 } );
		c.mesh = new THREE.Mesh( geo, mat ); c.mesh.userData.sh = 1; c.mesh.matrixAutoUpdate = false;
		stagger( c.mesh ); // its buffers and the atlas go to the card with the reveal budget (reveal.js)
		this.group.add( c.mesh );

	}

}
