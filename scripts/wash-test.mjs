// Car washes and dirt: the list is sane and the dirt adds up as the scope says (npm test).
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Dirt, FILM_CAP, SOFT, GLOSS_M } from '../src/dirt.js';
import { CoinWash, PANELS, MEDAL, TIME } from '../src/coinwash.js';

const D = JSON.parse( readFileSync( new URL( '../src/wash-data.json', import.meta.url ) ) );
const AREA = JSON.parse( readFileSync( new URL( './area.json', import.meta.url ) ) ).map( ( [ e, n ] ) => [ e - 542000, 6589000 - n ] );
const inside = ( x, z ) => { let c = false; for ( let i = 0, j = AREA.length - 1; i < AREA.length; j = i ++ ) if ( ( AREA[ i ][ 1 ] > z ) !== ( AREA[ j ][ 1 ] > z ) && x < ( AREA[ j ][ 0 ] - AREA[ i ][ 0 ] ) * ( z - AREA[ i ][ 1 ] ) / ( AREA[ j ][ 1 ] - AREA[ i ][ 1 ] ) + AREA[ i ][ 0 ] ) c = ! c; return c; };
assert.ok( D.length >= 60, 'washes: ' + D.length );
assert.equal( new Set( D.map( d => d.k ) ).size, D.length, 'keys are unique' );
for ( const d of D ) {

	assert.ok( Number.isInteger( d.k ) && Math.abs( d.k ) < 16777216, 'key in the server\'s range: ' + d.osm );
	assert.ok( [ 0, 1, 2 ].includes( d.t ) && d.n, 'kind and name: ' + d.osm );
	assert.ok( Math.abs( Math.hypot( ...d.u ) - 1 ) < 0.01, 'unit direction: ' + d.osm );
	assert.ok( inside( ...d.c ), 'inside the map: ' + d.osm );
	assert.ok( d.bays >= 1 && d.l >= 4 && d.w / d.bays >= ( d.t === 2 ? 3 : 4 ), 'a car fits each lane or bay: ' + d.osm + ' ' + d.w + ' / ' + d.bays );
	if ( d.t === 0 ) assert.ok( d.l >= 9 && d.l <= 45, 'a hall\'s length: ' + d.osm + ' ' + d.l );

}

// the way to a drive-through's door is kept free (src/wash-ways.js), and only there
{ const { washWays } = await import( '../src/wash-ways.js' ), washWay = washWays( D ); const d = D.find( d => d.t === 0 && d.thru ), at = ( a, c ) => [ d.c[ 0 ] + d.u[ 0 ] * a - d.u[ 1 ] * c, d.c[ 1 ] + d.u[ 1 ] * a + d.u[ 0 ] * c ];
	assert.ok( washWay( ...at( - d.l / 2 - 8, 0 ) ) && washWay( ...at( d.l / 2 + 8, 0 ) ), 'both doors of a hall one drives through' ); assert.ok( ! washWay( ...at( 0, d.w / 2 + 6 ) ) && ! washWay( ...at( - d.l / 2 - 30, 0 ) ), 'not beside it, not far out' ); }
for ( const t of [ 0, 1, 2 ] ) assert.ok( D.filter( d => d.t === t ).length >= 10, 'ten or more of kind ' + t );

// dirt (25 Dec 2026): asphalt leaves a film that stops at FILM_CAP, gravel dust, grass mud; a wash takes it all, half a wash leaves what was not sprayed
const mem = {}, store = { get: ( k, d ) => k in mem ? mem[ k ] : d, set: ( k, v ) => { mem[ k ] = v; } };
const drive = ( d, km, surf ) => { for ( let m = 0; m < km * 1000; m += 20 ) d.add( 20, surf ); };
const dirt = new Dirt( store ); dirt.setCar( 'a' );
drive( dirt, 20, 1 ); assert.ok( dirt.lvl > 0.08 && dirt.lvl < 0.13, '20 km of asphalt barely shows: ' + dirt.lvl );
drive( dirt, 600, 1 ); assert.ok( dirt.film > 0.38 && dirt.lvl <= FILM_CAP + 1e-6 && dirt.dust === 0 && dirt.mud === 0, 'asphalt alone stops at the cap: ' + dirt.lvl );
dirt.setCar( 'b' ); assert.equal( dirt.lvl, 0, 'another car starts clean' );
let km = 0; while ( dirt.lvl < 0.999 && km < 100 ) { drive( dirt, 0.1, 0 ); km += 0.1; }
assert.ok( Math.abs( km - SOFT[ 0 ][ 0 ] / 1000 ) < 0.5, 'grass: about 14 km to full, was ' + km.toFixed( 1 ) );
assert.ok( dirt.mud > 0.99 && dirt.wh.mud > 0.95 && dirt.wet === 1, 'mud, wet, on the wheels too' );
dirt.tick( 80 ); assert.equal( dirt.wet, 0, 'mud dries' );
drive( dirt, 4, 1 ); assert.ok( dirt.wh.mud < 0.25 && dirt.mud > 0.9, 'asphalt cleans the tyres, not the body' );
drive( dirt, 17, 3 ); assert.ok( dirt.dust > 0.9 && dirt.lvl <= 1 && dirt.mud < 0.1, 'gravel covers the mud with dust' );
dirt.save( true ); const kept = [ dirt.film, dirt.dust, dirt.mud ];
dirt.setCar( 'a' ); assert.ok( Math.abs( dirt.film - FILM_CAP ) < 0.03, 'each car keeps its own dirt' );
dirt.setCar( 'b' ); [ 'film', 'dust', 'mud' ].forEach( ( k, i ) => assert.ok( Math.abs( dirt[ k ] - kept[ i ] ) < 0.002, 'and which kind: ' + k ) );
mem.dirt1.old = [ 0.6, 0.2, 0.15, 0.09 ]; dirt.all = mem.dirt1; dirt.setCar( 'old' ); assert.equal( dirt.mud, 0.6, 'dirt saved the old way is still there' );
dirt.setCar( 'a' ); const l0 = dirt.lvl; dirt.wipe( 0.5 ); assert.ok( Math.abs( dirt.left() - 0.5 ) < 0.05, 'half wiped' );
dirt.settle(); assert.ok( Math.abs( dirt.lvl - l0 / 2 ) < 0.03, 'a wash left half done leaves half the dirt' );
dirt.clean(); assert.equal( dirt.lvl, 0 ); assert.equal( mem.dirt1.a, undefined, 'a clean car is not kept' );
// hits: a tree leaves more than a post, a harder hit more than a light one, and it is mud
dirt.setCar( 'c' ); dirt.bump( 'tree', 0.5 ); const tree = dirt.lvl; assert.ok( tree > 0.018 && tree < 0.03 && dirt.mud === tree, 'a tree at a middling hit: ' + tree );
dirt.setCar( 'd' ); dirt.bump( 'metal', 0.5 ); assert.ok( dirt.lvl < tree / 2, 'a post leaves less than a tree' );
dirt.setCar( 'e' ); dirt.bump( 'tree', 1 ); assert.ok( dirt.lvl > tree, 'harder: more' );
// the dirt leans with the body: a point of the shell reads the same place of the pattern however the body rolls, dives or heaves
{ const root = new THREE.Group(), body = new THREE.Group(); root.add( body ); root.position.set( 40, 3, - 7 ); root.rotation.y = 0.8; body.position.y = - 0.56; body.userData.p0 = body.position.clone();
	const d = new Dirt( store ), pt = new THREE.Vector3( 0.8, 0.7, - 1.6 ), at = () => { d.frame(); return pt.clone().applyMatrix4( body.matrixWorld ).applyMatrix4( d.U.uDirtInv.value ); };
	d.car = { root, body, wheels: [] }; const rest = at(); assert.ok( rest.distanceTo( pt.clone().add( body.position ) ) < 1e-6, 'at rest: the car frame, as the wash mask is laid out' );
	body.rotation.set( 0.05, 0, 0.09 ); body.position.set( 0.04, - 0.61, 0.02 ); assert.ok( at().distanceTo( rest ) < 1e-6, 'leaning, diving: the dirt goes with the shell' ); }
// the wipers (src/windscreen.js): they start by themselves, wipe the fans clean, stop; the corners keep their dirt; asphalt seldom needs them
{ const S = dirt.screen; dirt.setCar( 'w' ); S.has = true; let runs = 0, t = 0;
	const go = ( km, surf ) => { runs = 0; for ( let m = 0; m < km * 1000; m += 0.4 ) { dirt.add( 0.4, surf ); if ( dirt.tick( 1 / 60 ) === 'start' ) runs ++; } return runs; };
	assert.ok( go( 6, 1 ) === 0, 'not in six kilometres of a clean street' );
	const g = go( 6, 3 ); assert.ok( g >= 3 && g <= 8, 'gravel: every kilometre or so, was ' + g + ' in 6 km' );
	S.a = 0.9; dirt.tick( 0.01 ); assert.equal( S.dir, 1 ); while ( S.dir && t < 10 ) { dirt.tick( 1 / 60 ); t += 1 / 60; }
	assert.ok( S.a === 0 && t < 5 && S.out > 0.3, 'clean in ' + t.toFixed( 1 ) + ' s, the corners not' ); dirt.clean(); assert.equal( S.out, 0, 'a wash does the corners' ); S.has = false; }

// the hand wash's sponge (src/wash-hand.js): the dirt goes where it rubs and nowhere else, foam is seen there although the dirt is gone
{ const d = new Dirt( store ); d.setCar( 'hand' ); d.lvl = 0.8; d.foamFree = true; d.scrub( { x: 0.9, y: 0.5, z: 1 }, 0.3, 235 ); d.flush(); const hit = d.mask.findIndex( m => m === 0 );
	assert.ok( hit >= 0 && d.pix[ hit * 4 + 1 ] > 200, 'foam on the clean trail' ); assert.ok( d.left() > 0.9, 'the rest is still dirty' ); d.clean(); assert.equal( Math.max( ...d.foam ), 0, 'no foam after the wash' ); }

// Mündipesu (src/coinwash.js), played by a steady hand: over the left side, the roof and the right side in rows, the view turned
// in between (nothing sprayed for `turn` seconds). plan: [ program, metres a second ] passes.
const rows = side => side === 0 ? [ [ 0.9, 0.3 ], [ 0.9, 0.95 ] ] : side === 1 ? [ [ 0.45, 1.4 ], [ - 0.45, 1.4 ] ] : [ [ - 0.9, 0.95 ], [ - 0.9, 0.3 ] ];
const play = ( plan, turn = 1.2 ) => {

	const d = new Dirt( store ); d.setCar( 'coin' ); d.lvl = 0.8;
	const G = new CoinWash( d ), dt = 1 / 60; let dings = 0;
	for ( const [ prog, speed ] of plan ) {

		G.setProg( prog );
		for ( let side = 0; side < 3; side ++ ) {

			for ( let t = 0; t < turn && ! G.over; t += dt ) dings += G.step( dt, null ).length;
			let dir = 1;
			for ( const [ x, y ] of rows( side ) ) { for ( let z = - 2.1; z <= 2.1 && ! G.over; z += speed * dt ) dings += G.step( dt, { x, y, z: z * dir } ).length; dir = - dir; }

		}

	}

	return { ...G.end(), dings, G, d };

};
const pro = play( [ [ 0, 2.6 ], [ 1, 1.5 ], [ 2, 2.6 ] ] ), rinse = play( [ [ 1, 0.5 ], [ 1, 0.5 ] ] ), noWax = play( [ [ 0, 2.0 ], [ 1, 1.2 ] ], 1.8 ), sloppy = play( [ [ 0, 4 ], [ 1, 3 ], [ 2, 4 ] ], 2.5 ), idle = play( [] );
assert.equal( new Set( pro.G.pan ).size, PANELS.length, 'every panel has cells' );
assert.ok( pro.G.n.every( n => n > 20 ), 'no panel is a sliver: ' + pro.G.n );
assert.equal( pro.medal, 3, 'foam, rinse and wax in time is gold: ' + pro.score );
assert.ok( pro.full && pro.dings === PANELS.length && pro.bonus > 0 && pro.time > 5, 'all seven panels chime and seconds are left: ' + pro.dings + ' ' + pro.time );
assert.ok( rinse.medal <= 1 && rinse.score < MEDAL[ 1 ], 'the pressure wash alone stays under silver: ' + rinse.score );
assert.equal( noWax.medal, 2, 'foam and rinse without wax is silver: ' + noWax.score );
assert.ok( sloppy.medal < 3 && sloppy.top < pro.top, 'a hasty hand gets no gold and a smaller multiplier: ' + sloppy.score );
assert.ok( idle.score === 0 && idle.medal === 0 && ! idle.full, 'nothing sprayed: nothing won' );
assert.ok( pro.top <= 3 && pro.score < 4000, 'the score stays inside the board\'s range' );
// the clock ends it; the layers are gone after the wash, the wax shines for GLOSS_M metres
{ const d = new Dirt( store ); d.setCar( 'clock' ); d.lvl = 0.5; const G = new CoinWash( d ); for ( let t = 0; t < TIME + 1; t += 0.1 ) G.step( 0.1, null ); assert.ok( G.over, 'the clock ends the wash' ); assert.equal( d.U.uDirtFx.value.x, 1, 'the foam layer is on during a wash' ); d.settle(); assert.ok( Math.abs( d.lvl - 0.5 ) < 0.01, 'a wash with nothing done leaves the dirt' ); assert.equal( d.U.uDirtFx.value.x, 0 ); }
{ const d = pro.d; d.clean(); d.gloss = GLOSS_M; d.push(); assert.equal( d.U.uDirtFx.value.y, 1, 'a waxed car shines' ); d.add( GLOSS_M, 1 ); assert.equal( d.U.uDirtFx.value.y, 0, 'and stops after three kilometres' ); assert.equal( d.U.uDirtFx.value.x, 0 ); }
console.log( 'wash-test ok:', D.length, 'washes; coin wash: pro', pro.score, 'rinse', rinse.score, 'no wax', noWax.score, 'sloppy', sloppy.score );
