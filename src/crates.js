import * as THREE from 'three';

// Part crates (Martin, 19 Dec 2026, project doc claude/tuuning-skoop.md): six crates hidden in real Tallinn places, each
// holds one tuning part (four wheels, two spoilers: src/tuning.js, src 'crate'). Drive up to one outside a race and the
// part is the account's, for every car. No pillar and nothing on the big map; the minimap shows a crate within 250 m.
// A crate is a 1.1 m box with a yellow band, turning slowly half a metre over the ground. Collected parts live in the
// store (`parts`, on the account's save: src/cloudsave.js); a crate whose part is owned is not put up.
// x, z: world metres on a street, y: the ground there (found by spawning beside the place in the game and reading where
// the car stood: .claude/rules/tuning.md). `name` is only a note of where it is; a player never sees it.
export const CRATES = [
	{ part: 'dish', kind: 'wheel', name: 'Kalasadama tn, Linnahalli kõrval', x: 790, y: 4.85, z: -1195.1 },
	{ part: 'infinity', kind: 'wheel', name: 'Kopli poolsaare tipp', x: -5165.1, y: 7.88, z: -3252 },
	{ part: 'comet', kind: 'wheel', name: 'Kõrkja tee, Pirita kloostri juures', x: 5432.2, y: 6.46, z: -3479 },
	{ part: 'pony', kind: 'wheel', name: 'Soone tn, Nõmme', x: -4544.1, y: 27.04, z: 4885.1 },
	{ part: 'touring', kind: 'spoiler', name: 'Silluse tn, Lasnamäe', x: 6583, y: 41.47, z: 846.2 },
	{ part: 'step', kind: 'spoiler', name: 'Köömne tn, Lilleküla', x: -2839.6, y: 4.36, z: 1124 },
];
const SHOW = 170, HIDE = 220, TAKE = 4.2;

let geo = null, mats = null;
function parts() {

	if ( geo ) return;
	geo = { box: new THREE.BoxGeometry( 1.1, 1.1, 1.1 ), band: new THREE.BoxGeometry( 1.14, 0.2, 1.14 ), edge: new THREE.BoxGeometry( 1.16, 0.09, 0.09 ) };
	mats = { box: new THREE.MeshStandardMaterial( { color: 0x2b3038, metalness: 0.6, roughness: 0.45 } ), band: new THREE.MeshStandardMaterial( { color: 0xffb400, emissive: 0xffb400, emissiveIntensity: 0.35, roughness: 0.5 } ), edge: new THREE.MeshStandardMaterial( { color: 0x9aa0a8, metalness: 0.9, roughness: 0.3 } ) };

}
function build() {

	parts();
	const g = new THREE.Group(), spin = new THREE.Group();
	spin.add( new THREE.Mesh( geo.box, mats.box ), new THREE.Mesh( geo.band, mats.band ) );
	for ( const y of [ - 0.55, 0.55 ] ) for ( const [ ry, x, z ] of [ [ 0, 0, 0.55 ], [ 0, 0, - 0.55 ], [ Math.PI / 2, 0.55, 0 ], [ Math.PI / 2, - 0.55, 0 ] ] ) { const e = new THREE.Mesh( geo.edge, mats.edge ); e.position.set( x, y, z ); e.rotation.y = ry; spin.add( e ); }
	spin.traverse( o => { if ( o.isMesh ) { o.castShadow = true; o.receiveShadow = false; } } );
	spin.rotation.set( 0.0, 0, 0.0 );
	g.add( spin ); g.userData.spin = spin;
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
			else if ( want && ! s.mesh ) { s.mesh = build(); s.mesh.position.set( s.x, s.y, s.z ); this.scene.add( s.mesh ); }
			if ( s.mesh ) { const p = s.mesh.userData.spin; p.rotation.y += dt * 0.9; p.position.y = 1.15 + Math.sin( this.t * 1.7 ) * 0.1; }
			if ( free && ! has && d < TAKE && Math.abs( y - s.y ) < 3.5 ) { this.owned.add( s.part ); if ( s.mesh ) { this.scene.remove( s.mesh ); s.mesh = null; } this.onFind( s ); }

		}

	}

}
