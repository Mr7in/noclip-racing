import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { staggerAdds } from './reveal.js';

// Part crates (Martin, 19 Dec 2026, project doc claude/tuuning-skoop.md): seven crates hidden in real places, each
// holds one tuning part (five wheels, two aero discs: src/tuning.js, src 'crate'). Drive up to one outside a race and the
// part is the account's, for every car. No pillar and nothing on the big map; the minimap shows a crate within 250 m.
// A crate is a red steel toolbox with a hammer and a wrench (build(), 20 Dec 2026). Collected parts live in the
// store (`parts`, on the account's save: src/cloudsave.js); a crate whose part is owned is not put up.
// x, z: world metres on a street, y: the ground there (found by spawning beside the place in the game and reading where
// the car stood: .claude/rules/tuning.md). `name` is only a note of where it is; a player never sees it.
export const CRATES = [
	{ part: 'dish', kind: 'wheel', name: 'Kalasadama tn, Linnahalli kõrval', x: 790, y: 4.85, z: -1195.1 },
	{ part: 'infinity', kind: 'wheel', name: 'Kopli poolsaare tipp', x: -5165.1, y: 7.88, z: -3252 },
	{ part: 'comet', kind: 'wheel', name: 'Kõrkja tee, Pirita kloostri juures', x: 5432.2, y: 6.46, z: -3479 },
	{ part: 'pony', kind: 'wheel', name: 'Soone tn, Nõmme', x: -4544.1, y: 27.04, z: 4885.1 },
	{ part: 'dslot', kind: 'aero', name: 'Silluse tn, Lasnamäe', x: 6583, y: 41.47, z: 846.2 },
	{ part: 'dring', kind: 'aero', name: 'Köömne tn, Lilleküla', x: -2839.6, y: 4.36, z: 1124 },
	{ part: 'stud', kind: 'wheel', name: 'An-12, Keila (in the hold: src/laane.js)', x: -18880, y: 27.31, z: 12974.3, up: 1 }, // up: only a car on that floor gets it, not one driving past outside
];
const SHOW = 170, HIDE = 220, TAKE = 5.5;

// The crate (Martin, 20 Dec 2026: bigger, not an anonymous black and yellow box): a red steel toolbox, 2.2 m long and 1.3 m tall, with a
// lid, a carrying handle, drawers, a hammer and a wrench lying on the lid and the same two crossed on both long sides.
// Built once, shared by every crate; it turns slowly half a metre over the street.
let proto = null;
function emblem() {

	const c = document.createElement( 'canvas' ); c.width = c.height = 256; const g = c.getContext( '2d' );
	g.fillStyle = '#f2f2f2'; g.beginPath(); g.arc( 128, 128, 120, 0, 7 ); g.fill();
	g.fillStyle = '#b3121a'; g.beginPath(); g.arc( 128, 128, 104, 0, 7 ); g.fill();
	g.fillStyle = '#ffffff'; g.strokeStyle = '#ffffff'; g.lineCap = 'round';
	g.save(); g.translate( 128, 128 ); g.rotate( - Math.PI / 4 ); // the wrench
	g.lineWidth = 22; g.beginPath(); g.moveTo( 0, - 62 ); g.lineTo( 0, 58 ); g.stroke();
	g.beginPath(); g.arc( 0, - 74, 30, 0, 7 ); g.fill(); g.fillStyle = '#b3121a'; g.fillRect( - 11, - 112, 22, 40 ); g.fillStyle = '#ffffff';
	g.restore(); g.save(); g.translate( 128, 128 ); g.rotate( Math.PI / 4 ); // the hammer
	g.lineWidth = 20; g.beginPath(); g.moveTo( 0, - 40 ); g.lineTo( 0, 78 ); g.stroke();
	g.fillRect( - 46, - 78, 92, 38 );
	g.restore();
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;

}
function build() {

	if ( ! proto ) {

		const red = new THREE.MeshStandardMaterial( { color: 0xe01e26, emissive: 0x5a0508, metalness: 0.45, roughness: 0.35 } ), dark = new THREE.MeshStandardMaterial( { color: 0x22252b, metalness: 0.5, roughness: 0.5 } );
		const steel = new THREE.MeshStandardMaterial( { color: 0xc9ced6, metalness: 1, roughness: 0.25 } ), wood = new THREE.MeshStandardMaterial( { color: 0xb07a3c, roughness: 0.7 } );
		const badge = new THREE.MeshStandardMaterial( { map: emblem(), roughness: 0.5, transparent: true, alphaTest: 0.5 } );
		const L = 1.6, H = 0.78, D = 0.78, G = { red: [], dark: [], steel: [], wood: [] };
		const box = ( k, sx, sy, sz, x, y, z, ry = 0, rz = 0 ) => { const b = new THREE.BoxGeometry( sx, sy, sz ); if ( rz ) b.rotateZ( rz ); if ( ry ) b.rotateY( ry ); b.translate( x, y, z ); G[ k ].push( b ); };
		box( 'red', L, H, D, 0, H / 2, 0 ); // the body
		box( 'red', L + 0.04, 0.16, D + 0.04, 0, H + 0.08, 0 ); // the lid
		box( 'dark', L + 0.05, 0.03, D + 0.05, 0, H - 0.005, 0 ); // the lid's seam
		for ( const y of [ 0.2, 0.42 ] ) for ( const z of [ - 1, 1 ] ) box( 'dark', L - 0.12, 0.02, 0.012, 0, y, z * ( D / 2 + 0.004 ) ); // drawer lines
		for ( const z of [ - 1, 1 ] ) box( 'steel', 0.3, 0.035, 0.03, 0, 0.53, z * ( D / 2 + 0.012 ) ); // drawer pulls
		for ( const x of [ - 1, 1 ] ) for ( const z of [ - 1, 1 ] ) box( 'steel', 0.07, H + 0.17, 0.07, x * ( L / 2 + 0.005 ), ( H + 0.17 ) / 2, z * ( D / 2 + 0.005 ) ); // corners
		for ( const x of [ - 0.32, 0.32 ] ) box( 'dark', 0.05, 0.14, 0.05, x, H + 0.23, 0 ); // the handle's posts
		box( 'dark', 0.74, 0.05, 0.07, 0, H + 0.3, 0 ); // the handle
		// the hammer, lying across the lid
		const hy = H + 0.2;
		box( 'wood', 0.75, 0.06, 0.06, - 0.1, hy, 0.2, 0.25 ); box( 'steel', 0.11, 0.11, 0.3, - 0.47, hy + 0.025, 0.29, 0.25 );
		// the wrench: a shaft and two open jaws
		box( 'steel', 0.7, 0.035, 0.08, 0.15, hy - 0.01, - 0.2, - 0.3 );
		for ( const e of [ - 1, 1 ] ) { const x = 0.15 + e * 0.38 * Math.cos( 0.3 ), z = - 0.2 + e * 0.38 * Math.sin( 0.3 ); const r = new THREE.TorusGeometry( 0.075, 0.03, 6, 12, Math.PI * 1.45 ); r.rotateX( Math.PI / 2 ); r.rotateY( e > 0 ? 0.3 + 0.9 : 0.3 + Math.PI + 0.9 ); r.translate( x, hy - 0.01, z ); G.steel.push( r ); }
		const g = new THREE.Group(), mat = { red, dark, steel, wood };
		for ( const k in G ) { const m = new THREE.Mesh( mergeGeometries( G[ k ] ), mat[ k ] ); m.castShadow = true; g.add( m ); }
		for ( const z of [ - 1, 1 ] ) { const e = new THREE.Mesh( new THREE.PlaneGeometry( 0.5, 0.5 ), badge ); e.position.set( 0.42, 0.42, z * ( D / 2 + 0.014 ) ); if ( z < 0 ) e.rotation.y = Math.PI; g.add( e ); }
		proto = g;

	}
	const g = new THREE.Group(), spin = proto.clone();
	spin.scale.setScalar( 1.4 ); spin.position.y = 0.45; g.add( spin ); g.userData.spin = spin;
	return g;

}

export class Crates {

	// owned: the Set of part ids the account has; onFind( crate ) when the player drives up to one
	constructor( { scene, owned, onFind } ) {

		this.scene = scene; this.owned = owned; this.onFind = onFind; this.t = 0;
		this.spots = CRATES.map( c => ( { ...c, mesh: null } ) );

	}

	left() { return this.spots.filter( s => ! this.owned.has( s.part ) ).length; }
	// crates within r metres of (x, z) that are not found yet (the minimap)
	near( x, z, r ) { return this.spots.filter( s => ! this.owned.has( s.part ) && Math.hypot( s.x - x, s.z - z ) < r ); }

	update( dt, x, y, z, free ) {

		this.t += dt;
		for ( const s of this.spots ) {

			const has = this.owned.has( s.part ), d = has ? 1e9 : Math.hypot( s.x - x, s.z - z );
			const want = d < ( s.mesh ? HIDE : SHOW );
			if ( ! want && s.mesh ) { this.scene.remove( s.mesh ); s.mesh = null; }
			else if ( want && ! s.mesh ) { s.mesh = build(); s.mesh.position.set( s.x, s.y, s.z ); staggerAdds( s.mesh ); this.scene.add( s.mesh ); }
			if ( s.mesh ) { const p = s.mesh.userData.spin; p.rotation.y += dt * 0.6; p.position.y = 0.45 + Math.sin( this.t * 1.7 ) * 0.08; }
			if ( free && ! has && d < TAKE && ( s.up ? y > s.y : Math.abs( y - s.y ) < 3.5 ) ) { this.owned.add( s.part ); if ( s.mesh ) { this.scene.remove( s.mesh ); s.mesh = null; } this.onFind( s ); }

		}

	}

}
