// What the places built by hand tell the street builder and the world about a spot: whose ground it is, what may stand there, whose paving lies over the map's.
// Every answer comes from data alone, with no scene, no mesh and no page (each place's `-rules.js`, src/track-rules.js): the same module can be asked on the
// main thread and, when the builder moves there, in a worker. main.js wires the hooks below into roads.js, world.js, walls.js and raceway.js; the classes that
// draw the places read the same rule files, so the picture and the builder cannot disagree. `node scripts/place-rules-test.mjs` loads it without a browser.
import { clearAt as footballClear, ownAt as footballOwn } from './football-rules.js';
import { clearAt as platformClear } from './platforms-rules.js';
import { clearAt as songGroundsClear, asphaltAt as songGroundsAsphalt } from './lauluvaljak.js';
import { clearAt as freedomClear, ownAt as freedomOwn, bastionWallGone, over as freedomOver } from './vabaduse-rules.js';
import { parkWallGone, rampWay } from './vabaduse-park-rules.js';
import { clearAt as skiClear, ownAt as skiOwn } from './skijump-rules.js';
import { clearAt as stuntClear } from './stuntpark-rules.js';
import { sadamClear } from './vanasadam-rules.js';
import { bussiparkClear } from './bussipark-rules.js';
import { trolliClear } from './trollipark-rules.js';
import { kristiineClear } from './kristiine-rules.js';
import { kopliClear } from './kopli-rules.js';
import { gymClear, over as airportOver } from './airport-rules.js';
import { clearAt as memorialClear, ownAt as memorialOwn } from './maarjamae-rules.js';
import { clearAt as harjuClear, ownAt as harjuOwn, wallGone as harjuWalls, over as harjuOver } from './harjumagi-rules.js';
import { clearAt as viruClear } from './virugate-rules.js';
import { clearAt as rampClear, ownAt as rampOwn } from './tammsaare-ramp-rules.js';
import { clearAt as towerClear, ownAt as towerOwn } from './teletorn-rules.js';
import { clearAt as pakriClear, ownAt as pakriOwn, wallGone as pakriWalls } from './pakri-rules.js';
import { clearAt as laaneClear, deckGone } from './laane-rules.js';
import { clearAt as landmarkClear, onPiritaSild, deckGone as rippGone } from './landmarks-rules.js';
import { clearAt as cruiseClear, deckGone as cruiseGone } from './cruise-rules.js';
import { deckClear } from './malls-rules.js';
import { pitAt, clearAt as pitClear } from './pits.js';
import { jaanimaeClear, JAANIMAE } from './jaanimae-rules.js';
import { vasalemmaClear, VASALEMMA } from './vasalemma-rules.js';
import { gateClear, gateView } from './citygates-rules.js';
import { clearAt as lindaClear } from './linda-rules.js';
import { clearAt as museumClear } from './evm-rules.js';
import { railClear } from './railway-rules.js';
import { clearAt as stopClear } from './stops-rules.js';
import { iceClear } from './ice-rules.js';
import { zooTrackClear } from './zootrain-rules.js';
import { wayAt as speedwayWay } from './speedway-rules.js';
import { ownAt as hillOwn, clearAt as hillClear, over as hillOver } from './nomme-hill-rules.js';
import { clearAt as turgClear, deckGone as nommeGone } from './nomme-turg-rules.js';
import { over as fuelOver } from './fuel-rules.js';
import { TABASALU } from './tabasalu-rules.js';
import { TRACKS } from './track-rules.js';

// every purpose-built track of src/kart-track.js, in main.js's order; the two gravel tracks with their place's own additions
const KARTS = [ TRACKS.oismae, TRACKS.laitseRing, TRACKS.laitseRx, JAANIMAE, VASALEMMA, TRACKS.speedway ];

// no trees or street furniture inside the stage and the towers, on the terrace, under the masts (and the Harku quarry's floor, the gymkhana courses' lanes)
export const placeClear = ( x, z ) => cruiseClear( x, z ) || hillClear( x, z ) || turgClear( x, z ) || footballClear( x, z ) || platformClear( x, z ) || songGroundsClear( x, z ) || freedomClear( x, z ) || skiClear( x, z ) || stuntClear( x, z ) || sadamClear( x, z ) || bussiparkClear( x, z ) || trolliClear( x, z ) || kristiineClear( x, z ) || kopliClear( x, z ) || gymClear( x, z ) || memorialClear( x, z ) || harjuClear( x, z ) || viruClear( x, z ) || rampClear( x, z ) || towerClear( x, z ) || pakriClear( x, z ) || laaneClear( x, z ) || landmarkClear( x, z ) || deckClear( x, z ) || pitClear( x, z ) || TRACKS.oismae.clear( x, z ) || jaanimaeClear( x, z ) || vasalemmaClear( x, z ) || gateClear( x, z ) || railClear( x, z ) || stopClear( x, z ) || lindaClear( x, z ) || museumClear( x, z ) || iceClear( x, z );
// world.js `treeClear`: no map tree there (also in a city gate's line of sight, on the zoo train's loop, on the way into the speedway)
export const treeClear = ( x, z ) => placeClear( x, z ) || gateView( x, z ) || zooTrackClear( x, z ) || speedwayWay( x, z, 5 );
// raceway.js `noRail`: no crash barrier of a street circuit across a purpose-built track
export const noRail = ( x, z ) => KARTS.some( k => k.clear( x, z, 8 ) );

// roads.js's hooks, by the names the builder reads them under
export const ROAD_RULES = {
	clearAt: ( x, z ) => placeClear( x, z ) || zooTrackClear( x, z ) || speedwayWay( x, z, 0.5 ) || KARTS.some( k => k.clear( x, z, 8 ) ),
	asphaltAt: songGroundsAsphalt,
	// a place that lays its own ground: the map's surfaces there are not drawn
	own: ( x, z ) => footballOwn( x, z ) || freedomOwn( x, z ) || skiOwn( x, z ) || memorialOwn( x, z ) || harjuOwn( x, z ) || rampOwn( x, z ) || towerOwn( x, z ) || pakriOwn( x, z ) || hillOwn( x, z ) || !! pitAt( x, z ),
	// places that lay their own paving over the map (the airport's aprons, runway and taxiways; the fuel stations' forecourts; the kart tracks' asphalt; Vabaduse
	// väljak's cover): the map's paved areas under them are left out
	over: ( O => ( { near: flat => O.some( o => o.near( flat ) ), at: ( x, z ) => O.some( o => o.at( x, z ) ) } ) )( [ airportOver, fuelOver, freedomOver, harjuOver, hillOver, ...KARTS.map( k => k.over ) ] ),
	goneWay: rampWay, // (the map's own way down the car park's trench lay level over it)
	overSW: { near: f => freedomOver.near( f ) || hillOver.near( f ), at: ( x, z ) => freedomOver.at( x, z ) || hillOver.at( x, z ) }, // (Vabaduse väljak's cover lies over the raised pavements too: they go under it)
	// a kart track lays its own aprons (the map's pavements along the raceway road are left out), draws its own surface over the map's raceway road, and at
	// Laitse the map's raceway road does not move the ground under the track
	bare: ( x, z ) => TABASALU.site( x, z ) || KARTS.some( k => k.site( x, z ) ),
	hidden: ( x, z ) => TABASALU.covers( x, z ) || KARTS.some( k => k.covers( x, z ) ),
	level: ( x, z ) => { let f = 0; for ( const k of KARTS ) f = Math.max( f, k.level( x, z ) ); return f; },
};

// walls.js: the map's walls that a hand-built place replaces (the city's list, and Pakri's klint)
export const wallGoneCity = ( x, z ) => parkWallGone( x, z ) || bastionWallGone( x, z ) || harjuWalls( x, z );
export const wallGone = pakriWalls;
// roads.js DROP_WAYS, DROP_DECKS, LOW_RAIL: the lighthouse yard's drives at Pakri (pale gravel there, not asphalt); decks built by hand elsewhere (Vääna-Jõesuu's
// footbridge, Keila-Joa's hanging bridges, Nõmme sild); a deck whose railing is drawn by hand (Pirita sild)
export const DROP_WAY_IDS = [ 1003298, 1004451, 1012971 ];
export const DROP_DECK_TESTS = [ deckGone, rippGone, nommeGone, cruiseGone ];
export const LOW_RAIL_TESTS = [ onPiritaSild ];
