// Traffic lights and lane signs of the real junctions (Martin, 25 Dec 2026): portals and masts where the orthophoto shows their feet, the boards, arrows
// and lamps the street photos show on them (src/signals-data.json, made by hand with scripts/signals/*, every gantry names its photo).
// One mesh and one material a junction: steel, sign faces (one picture, public/signals/signs.webp, drawn by scripts/signals/atlas.py) and lamps together.
// A lamp is lit by the shader from the clock and its group's green (attribute `lamp`), so nothing is sent to the card as the lights change; the clock is
// the real time, so every player sees the same light. The map's guessed poles there are left out (signals-rules.js, roads.js). Rules: .claude/rules/signals.md
import * as THREE from 'three';
import { stagger } from './reveal.js';
import { idleStep } from './idle.js';
import { placeLite } from './place-tex.js';
import { JUNCTIONS, CYCLE } from './signals-rules.js';
import { buildJunction } from './signals-build.js';
import { Fall } from './signals-fall.js';
import OWN from './signals-own.json' with { type: 'json' };
export { ownSignal } from './signals-rules.js';

const NEAR = 650; // built from here (m)
const CITY = OWN.v; // the city file's own number: a new one is fetched, an old one stays in the browser

export class Signals {

	constructor( world, scene ) {

		this.world = world; this.t = 0; this.time = { value: 0 }; this.falls = [];
		this.group = new THREE.Group(); this.group.name = 'signals'; scene.add( this.group );
		this.items = JUNCTIONS.map( j => ( { j, x: j.c[ 0 ], z: j.c[ 1 ], state: 0, mesh: null, posts: [], y: null } ) );
		this.posts = []; this.mats = new Map(); this.atlas = null;
		// the rest of the city: its own file, asked for once the page is up; a cell = the junctions within 170 m, one mesh, its faces in one of the city's atlases
		this.ask();
		// the posts: a wall to a slow car, a fast one takes the whole mast or portal down (signals-fall.js; world.treesNear, as the city gates' posts)
		const near = world.treesNear.bind( world );
		world.treesNear = ( x, z, r, out = [] ) => { near( x, z, r, out ); for ( const p of this.posts ) if ( ! p.fallen && Math.abs( p.x - x ) < r && Math.abs( p.z - z ) < r ) out.push( p ); return out; };

	}

	ask() {

		fetch( `/signals/city.json?v=${ CITY }` ).then( r => { if ( ! r.ok ) throw new Error( r.status ); return r.json(); } ).then( d => {

			this.atlas = d.atlas; for ( const j of d.cells ) this.items.push( { j, x: j.c[ 0 ], z: j.c[ 1 ], state: 0, mesh: null, posts: [], y: null } );

		} ).catch( e => { console.warn( 'signals: the city', e ); setTimeout( () => this.ask(), 30000 ); } );

	}

	ground( x, z ) { const h = this.world.height( x, z ); return this.world.ground( x, z, h + 3 ); }

	material( a ) { // a: the city's atlas, undefined the pilot's

		if ( this.mats.has( a ) ) return this.mats.get( a );
		const mat = new Promise( ( ok, no ) => new THREE.TextureLoader().load( a === undefined ? '/signals/signs.webp' : `/signals/city-${ a }.webp?v=${ CITY }`, ok, undefined, no ) ).then( map => {

			map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = placeLite() ? 4 : 8;
			const m = new THREE.MeshLambertMaterial( { map, vertexColors: true } ), T = this.time;
			m.onBeforeCompile = s => {

				s.uniforms.uCycle = T;
				s.vertexShader = s.vertexShader.replace( '#include <common>', '#include <common>\nattribute vec3 lamp;\nvarying float vLit;\nuniform float uCycle;' )
					// lamp.x: -1 a sign's face (it throws the light back a little), 1 red, 2 amber, 3 green, 4 a pedestrians' red; y, z: its group's green in parts of the cycle.
					// Green blinks for its last 3 s, then 3 s of amber, red, and red with amber for 2 s before the next green (as in Estonia).
					.replace( '#include <begin_vertex>', `#include <begin_vertex>
	vLit = 0.0;
	if ( lamp.x < - 0.5 ) vLit = - 1.0;
	else if ( lamp.x > 0.5 ) {
		float s = fract( uCycle - lamp.y ) * ${ CYCLE }.0, len = ( lamp.z - lamp.y ) * ${ CYCLE }.0, on;
		bool go = s < len - 3.0, amber = ( s >= len - 3.0 && s < len ) || s > ${ CYCLE }.0 - 2.0;
		if ( lamp.x < 1.5 ) on = s >= len ? 1.0 : 0.0;
		else if ( lamp.x < 2.5 ) on = amber ? 1.0 : 0.0;
		else if ( lamp.x > 3.5 && lamp.x < 4.5 ) on = s >= len - 3.0 ? 1.0 : 0.0; // the pedestrians' red
		else on = go && ( s < len - 6.0 || fract( s ) < 0.5 ) ? 1.0 : 0.0;
		vLit = 1.0 + on;
	}` );
				s.fragmentShader = s.fragmentShader.replace( '#include <common>', '#include <common>\nvarying float vLit;' )
					.replace( '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	if ( vLit < - 0.5 ) totalEmissiveRadiance += diffuseColor.rgb * 0.25;
	else if ( vLit > 0.5 ) { float on = step( 1.5, vLit ); totalEmissiveRadiance += diffuseColor.rgb * on * 2.4; diffuseColor.rgb *= 0.16; }` );

			};
			m.customProgramCacheKey = () => 'signals';
			return m;

		} );
		this.mats.set( a, mat ); mat.catch( () => { this.mats.delete( a ); } );
		return mat;

	}

	update( dt, x, z ) {

		this.time.value = Date.now() / 1000 / CYCLE % 1;
		if ( this.falls.length ) this.fall( dt );
		this.t += dt; if ( this.t < 0.5 ) return; this.t = 0;
		const show = placeLite() ? 420 : 700;
		for ( const it of this.items ) {

			const d = Math.hypot( x - it.x, z - it.z ) - ( it.j.j ? it.j.r * 0.6 : 0 ); // (a cell is wide: from its edge)
			if ( it.state === 0 && d < NEAR ) {

				it.state = 1; const [ tx, ty ] = this.world.tileKey( it.x + 542000, - it.z + 6589000 );
				Promise.all( [ this.material( it.j.a ), this.world.loadTerrain( tx, ty ) ] ).then( ( [ mat ] ) => idleStep( 'signals', () => this.build( it, mat ) ) ).catch( e => { console.warn( 'signals', it.j.name, e ); it.state = 3; setTimeout( () => { it.state = 0; }, 20000 ); } );

			}

			if ( ! it.mesh ) continue;
			it.mesh.visible = d < show;
			if ( it.falls && it.falls.length && ! it.mesh.visible && it.state === 2 ) { it.falls = []; it.state = 1; this.material( it.j.a ).then( mat => idleStep( 'signals', () => this.build( it, mat ) ) ); } // (out of sight: mended)
			if ( d < 320 && it.state === 2 && this.moved( it ) ) { it.state = 1; this.material( it.j.a ).then( mat => idleStep( 'signals', () => this.build( it, mat ) ) ); } // (the streets came in and lie elsewhere than the bare ground)

		}

	}

	moved( it ) { return it.posts.some( p => { const y = this.ground( p.x, p.z ); return isFinite( y ) && Math.abs( y - p.y ) > 0.04; } ); }

	build( it, mat ) {

		const { build, posts } = buildJunction( it.j, ( x, z ) => { const y = this.ground( x, z ); return isFinite( y ) ? y : 0; }, it.j.a === undefined ? undefined : this.atlas[ it.j.a ] ), geo = build.geometry();
		const down = it.falls || []; it.falls = []; this.falls = this.falls.filter( f => f.it !== it );
		if ( it.mesh ) { it.mesh.geometry.dispose(); it.mesh.geometry = geo; }
		else { const g = new THREE.Group(); it.mesh = new THREE.Mesh( geo, mat ); it.mesh.name = 'signals ' + it.j.name; it.mesh.matrixAutoUpdate = false; it.mesh.userData.sh = 1; g.add( it.mesh ); stagger( g ); this.group.add( g ); }
		this.posts = this.posts.filter( p => p.it !== it );
		it.posts = posts; it.items = [ ...new Set( posts.map( p => p.item ) ) ];
		for ( const p of posts ) Object.assign( p, { it, type: - 1, solid: true, heavy: true, kind: 'metal', snd: 'metal', fallen: false, fell: ( dx, dz, sp ) => this.drop( it, p, dx, dz, sp ) } );
		for ( const f of down ) this.lay( it, f, true ); // (what lay on the ground lies there again)
		this.posts.push( ...posts.filter( p => ! p.bare ) ); it.state = 2;

	}

	// struck by the car: the whole mast or portal goes over, and what hangs on the same post with it
	drop( it, p, dx, dz, sp = 8 ) {

		if ( p.item.fallen ) return;
		const l = Math.hypot( dx, dz ) || 1;
		for ( const t of it.items ) { const k = t === p.item ? p.k : t.posts.findIndex( q => ( q.bare || p.bare ) && Math.hypot( q.x - p.x, q.z - p.z ) < 0.5 ); if ( k >= 0 && ! t.fallen ) this.lay( it, { n: it.items.indexOf( t ), k, dx: dx / l, dz: dz / l, sp } ); }

	}

	lay( it, f, still ) {

		const t = it.items[ f.n ]; if ( ! t ) return;
		t.fallen = true; for ( const q of t.posts ) q.fallen = true; it.falls.push( f );
		const at = it.mesh.geometry.attributes, F = new Fall( at.position.array, t.from, t.to, t.posts, f.k, f.dx, f.dz, f.sp );
		for ( let i = t.from; i < t.to; i ++ ) if ( at.lamp.getX( i ) > 0.5 ) at.lamp.setXYZ( i, 9, 0, 0 ); // (no current: its lamps are out)
		at.lamp.needsUpdate = true; F.it = it;
		if ( still ) F.finish(); else this.falls.push( F );
		at.position.needsUpdate = true;

	}

	fall( dt ) {

		for ( const f of this.falls ) { f.step( dt ); const p = f.it.mesh.geometry.attributes.position; p.addUpdateRange( f.from * 3, ( f.to - f.from ) * 3 ); p.needsUpdate = true; if ( f.landed > 0.05 && this.onLand ) this.onLand( f.landed ); }
		this.falls = this.falls.filter( f => ! f.done );

	}

}
