import * as THREE from 'three';
import { glNotice, glWait } from './gl-guard.js';
import { AER_OFF, AER_TINT } from './aerial.js'; // first: swaps three's fog chunks before anything compiles (aerial perspective)
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { GLINT, setGlint } from './glint.js';
import { World, toWorld, WALL_AO, WALL_AO_OFF } from './world.js';
import { FarCity } from './farcity.js';
import { Horizon, HORIZON_GLSL } from './horizon.js';
import { Skyline } from './skyline.js';
import { CLASSES as PI_CLASSES, classOf as piClass, classRange, piBadge, stockPi } from './pi.js';
import { Vehicle, CAR_SPECS, IDLE, ASSIST_PRESETS, DEFAULT_AID, presetOf } from './vehicle.js';
import { loadJolt, JoltSim } from './jolt-vehicle.js';
import { driftTune, DRIFT0, DTUNE } from './drive.js';
import { voiceFor } from './engine-voices.js';
import { WorldSounds } from './world-sounds.js';
import { buildCar, rumble, rumbleStop, loadCars, carColors, carFixed, carTunable, aeroFits, carModel, hasCarModel } from './car.js';
import { wheelPack, WHEEL_IDS, WHEEL_DATA } from './wheels.js';
import { WHEEL_UNLOCKS, WHEEL_ORDER, SRC_NAME, wheelOpen, AERO, AERO_UNLOCKS, aeroOpen, aeroSlot, PART_NOW, fxId, tunedSpec, fxText, STAGES, ENGINE, ENGINE_IDS, ENGINE_UNLOCKS, engineSort, engineName, engineOpen, carEngine } from './tuning.js';
import { Crates, CRATES } from './crates.js';
import { Workshops, WORKSHOPS, shopKeepOut } from './workshops.js';
import { PLACES as DEALERS, BRANDS, GIFTS as DEALER_GIFTS, XP as DEALER_XP, setDealers, brandCount, chinaCount, dealerBrand, visit as dealerVisit, at as dealerAt } from './dealers.js';
import { ShopCard } from './shopcard.js';
import { cloudCheck, cloudFlush } from './cloudsave.js';
import { initStreak } from './streak.js';
import { setGiftDays, giftHi, giftOpen, giftDay } from './streak-gifts.js';
import { PAINTS, WRAPS, STICKERS, LOOK_KINDS, NO_LOOK, lookOf, lookCode, paintHexOf } from './car-look.js';
import { MILES as STREAK_MILES } from './streak-core.js';
import { setStreakDays, streakFor, UNLOCKS, XP_UNLOCKS, levelFor, needFor, isOpen, nextUnlock, DISTRICTS, setNewPlayer, isNewPlayer, setSecretCheck, isHidden, SECRET_CARS, POLT_CARS, setPoltLevel, poltFor, RESCUE_CARS, setRescueDone, rescueFor, TOWNS, TLN_N, townOfCar, townOfToken, tlnCount, townCount, setTownTokens } from './badges.js';
import { Secrets } from './secret.js';
import { Ledger, levelFrac, xpFor, titleOf, titleAt, MAX_LEVEL, levelOfV1 } from './xp.js';
import './menu.css';
import './ui.css';
import './ui-v2.css';
import './menu-v4.css';
import './achieve.css';
import './profile.css';
import { playerPage } from './profile-page.js';
import { Achievements } from './achievements.js'; // the 200 achievements (.claude/rules/achievements.md)
import { initAchPage, initAchNotice, achBadge, achName } from './achieve-page.js';
import { ACH_BY } from './achieve-list.js';
import './pi.css';
import './phone-hud.css';
import { PhoneHud } from './phone-hud.js'; // a touch screen: one card per place in the HUD
import { initHub } from './hub.js';
import { avatarSVG, avatarOf, initEmblems, ownEmblem, ownCode, setOwnEmblem } from './avatar.js';
import { decode as decodeEmblem } from './emblem.js';
import { initEmblemEditor } from './emblem-editor.js';
import { toLest } from './lest.js';
import { store as bakeStore } from './bake.js';
import { Roads, DROP_WAYS, DROP_DECKS, LOW_RAIL } from './roads.js';
import { setPlaceTex } from './place-tex.js';
import { samples as fenceSamples } from './fences.js';
import { placeClear, treeClear, noRail, ROAD_RULES, wallGoneCity, wallGone, DROP_WAY_IDS, DROP_DECK_TESTS, LOW_RAIL_TESTS } from './place-rules.js';
import { Facades } from './facades.js';
import { Skids } from './skids.js';
import { Smoke } from './smoke.js';
import { tyreFx } from './tyre-fx.js';
import { ShopSigns } from './shopsigns.js';
import { Ads } from './ads.js';
import { TileMap, worldToEN, enToWorld, tileGen, warmOverview, prefetchTiles, setMapTheme, mapTheme, ME_COL, drawPoi, POI_COL } from './map.js';
import { Nav, navText, navIcon, fmtNavD } from './nav.js';
import { Live } from './live.js';
import { StreetFinder } from './streetfinder.js';
import { areaAt, wallGeometry } from './area.js';
import { readSpot, takeSpot, spotMoved } from './last-spot.js';
import { Game, fmtTime, fmtDrag, DRIFT_SECS, FB_SECS, STREET_JUMPS } from './modes.js';
import { ECO, THIRSTY, gaugeK } from './fuel-use.js';
import { Boonus, CLASSES, PREMIUM, premiumAt, needleAt, titleOfClass, rateOfV, classOf, weekId } from './boonus.js';
import { RoadRules } from './road-rules.js';
import { SpeedLimits, TOL } from './speed-limits.js';
import { t, getLang, setLang, localize } from './i18n.js';
import { Launch } from './launch.js';
import { account, usePi } from './account.js';
import { PART_PI } from './pi-parts.js';
import { Airport, gymkhanaTracks } from './airport.js';
import { Structures } from './structures.js';
import { Fuel } from './fuel.js';
import { Wash, WASHES, WASH_TOTAL, WASH_KIND } from './wash.js';
import { BOARD as COIN_BOARD } from './coinwash.js';
import { Dirt } from './dirt.js';
import { Malls } from './malls.js';
import { onShelter } from './chain-kit.js';
import { Signs } from './signs.js';
import { CityGates } from './citygates.js';
import { Signals } from './signals.js';
import { Harbour } from './harbour.js';
import { Vanasadam, sadamTracks } from './vanasadam.js';
import { Trollipark, trolliTracks, trolliKeepOut } from './trollipark.js';
import { Speedway } from './speedway.js';
import { ZooTrain } from './zootrain.js';
import { Bussipark, bussiparkTracks, bussiparkKeepOut } from './bussipark.js';
import { Kristiine, kristiineTracks } from './kristiine.js';
import { IceTrack, iceTracks, ICE_SITES, iceClear, iceSiteAt } from './ice.js';
import { Kopli, kopliTracks, kopliKeepOut } from './kopli.js';
import { CargoShips } from './ships.js';
import { Marinas } from './marinas.js';
import { Fleet } from './fleet.js';
import { Railway } from './railway.js';
import { Stops } from './stops.js';
import { Crossings } from './crossings.js';
import { STOPS, stopAt } from './stops-rules.js';
import { trainTime, trainAt, trip } from './railrace.js';
import { Linda } from './linda.js';
import { T1Show } from './t1-show.js';
import { Mural } from './mural.js';
import { GroundPaint } from './ground-paint.js';
import { hookPlatforms } from './platforms.js';
import { noPark } from './nopark.js';
import WASH_DATA from './wash-data.json';
import { UlemisteLot } from './ulemiste-lot.js';
import { CityCars } from './citycars.js';
import { STATIONS, CHAIN_TOTAL, nearestStation } from './fuel-stations.js';
import { Charge } from './charge.js';
import { CHARGERS, BRAND_TOTAL, nearestCharger, chargeKeepOut } from './charge-stations.js';
import { Tabasalu } from './tabasalu.js';
import { OismaeKart } from './oismae-kart.js';
import { LaitseRing, LaitseRx } from './laitse.js';
import { Jaanimae } from './jaanimae.js';
import { Vasalemma } from './vasalemma.js';
import { Vabaduse } from './vabaduse.js';
import { SkiJump } from './skijump.js';
import { StuntPark, stuntTracks } from './stuntpark.js';
import { QuarryWorks } from './quarry-works.js';
import { Concert, GIG } from './concert.js';
import { Kiik, KIIK, AUDIENCE } from './kiik.js';
import { Maarjamae } from './maarjamae.js';
import { Harjumagi } from './harjumagi.js';
import { NommeHill } from './nomme-hill.js';
import { NommeTurg } from './nomme-turg.js';
import { hookCruise } from './cruise.js';
import { hookJarve, maskCells as jarveCells, PARKED as JARVE_CARS } from './jarve.js';
import { Drag } from './drag.js'; // the drag race: lights, lines and the shift bar
import { DroneLens, lensK } from './drone-lens.js'; // the drone camera's depth of field
import { Drone } from './drone.js'; // the drone: flown by hand or after the car, takes pictures (src/drone-core.js)
import { BOARD as DRONE_BOARD, TARGETS as DRONE_TARGETS, RANGE as DRONE_RANGE, BATT_START as DRONE_START } from './drone-core.js';
import { BOARD as DRAG_BOARD, dragKeepOut, canDrag, at as dragAt, START as DRAG_START, DIST as DRAG_DIST, MID as DRAG_MID } from './drag-core.js';
import { Football, PITCHES } from './football.js';
import { ViruGate } from './virugate.js';
import { KeilaJuga } from './keilajuga.js';
import { CAR_INFO, carFigures } from './car-info.js';
import { GarageRamps } from './garage-ramps.js';
import { TammsaareRamp } from './tammsaare-ramp.js';
import { Teletorn } from './teletorn.js';
import { SHOT as TOWER_SHOT } from './teletorn-tower.js';
import { towerTracks, onTerrace } from './teletorn-climb.js';
import { Pakri, SHOT as PAKRI_SHOT } from './pakri.js';
import { Laane } from './laane.js';
import { Landmarks } from './landmarks.js';
import { setWallGone, setWallGoneCity } from './walls.js';
import { Raceway } from './raceway.js';
import { tickKnock } from './knock.js';
import { initScatter, tickScatter } from './tyrescatter.js';
import { tickLoose } from './trolley-scatter.js';
import { applyPoi } from './poi.js';
import { makeFlight, viewsAll, viewsIn } from './view-flight.js';
import { telemetry, track } from './telemetry.js';
import { TIERS, TIER_NAMES, gpuName, guessTier, Governor } from './quality.js';
import { tickReveal, revealPending, setWarm, setPrep, revealStats, revealPeek, setWarmLimit, forgetWarm } from './reveal.js';
import { Pacer, GpuTimer } from './pacing.js';
import { slot as idleSlot, starved, idleStats, nextIdle, idleSteps, idleTrace } from './idle.js';
import { CarShadow } from './carshadow.js';
import { CarEnv, REFL } from './carenv.js';
import { treeFade } from './foliage.js';
import { FX } from './streetfx.js';
import { Career, STARTERS } from './career.js';
import { Rescue } from './rescue.js';
import { SITES as RESCUE, JOBS as RESCUE_JOBS, boardOf as rescueBoard, hospitalFor } from './rescue-core.js';
import { LEVELS as POLT_LEVELS } from './courier.js';
import { kindCSS, kindCol, kindIcon, KINDS, DONE_COL } from './kinds.js';
import { BeaconLabels } from './beacons.js';
import { BodyMotion, SUSP } from './bodymotion.js';
import { loadDriver, Driver, Gauges, driverSeen } from './cockpit.js';
import { Filmer } from './filmer.js';
import * as CTL from './controls.js';
import { initCtlUI } from './ctlui.js';
import { Bench, BENCH_VER, BENCH_ROUTES, points as benchPoints } from './bench.js';
import { Probe } from './bench-probe.js';
import { DepthWarm } from './depth-warm.js';
import { canvasAsBytes } from './tex-bytes.js';
import { Ultra } from './ultra.js';
import { LOOK_GLSL, LookFx } from './lookfx.js';
import { Ladder } from './ladder.js';
import { ReplayBuffer, ReplayMark, replayState, replayRig, replayCamera, wheelRate, frameSize, clipCut, clipCode, clipPlace, REPLAY_CAMS, REPLAY_RATES, REPLAY_FRAMES } from './replay.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const $ = id => document.getElementById( id );
const UP = new THREE.Vector3( 0, 1, 0 ), DOWN = new THREE.Vector3( 0, - 1, 0 );
const BOUNDARY = 11000; // metres from the city centre: how far the overview map is warmed (the play area itself is a polygon, src/area.js)

// ---------- prefs ----------
const store = {
	get( k, d ) { try { const v = localStorage.getItem( 'tsoit2.' + k ); return v === null ? d : JSON.parse( v ); } catch { return d; } },
	set( k, v ) { try { localStorage.setItem( 'tsoit2.' + k, JSON.stringify( v ) ); } catch { /* private mode */ } },
};
// player emblems (src/emblem.js, src/avatar.js): this device's own, other players' from the server
initEmblems( { store, fetch: names => account.emblems( names ), who: () => account.user } );

// ---------- places ----------
const PLACES = [
	{ name: 'Kristiine', lat: 59.42752, lon: 24.72345 }, // the bus stop on Endla in front of Kristiine keskus
	{ name: 'Raekoja plats', lat: 59.43717, lon: 24.74535 },
	{ name: 'Vabaduse väljak', lat: 59.43353, lon: 24.7443 },
	{ name: 'Telliskivi', lat: 59.44006, lon: 24.72893 },
	{ name: 'Kadriorg', lat: 59.43808, lon: 24.78886 },
	{ name: 'Pirita tee', lat: 59.4473, lon: 24.8022 },
	{ name: 'Lennusadam', lat: 59.4516, lon: 24.738 },
	{ name: 'Ülemiste', lat: 59.4223, lon: 24.7985 },
	{ name: 'Mustamäe', lat: 59.4048, lon: 24.6885 },
];
{

	// private home spot: open once with ?home=LAT,LON (kept in this browser only)
	const hp = new URLSearchParams( location.search ).get( 'home' );
	if ( hp && /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test( hp ) ) {

		store.set( 'home', hp );
		history.replaceState( null, '', location.pathname );

	}

	const saved = store.get( 'home', null ) || ( () => { try { return JSON.parse( localStorage.getItem( 'tsoit.home' ) ); } catch { return null; } } )();
	if ( saved ) {

		const [ lat, lon ] = saved.split( ',' ).map( Number );
		PLACES.unshift( { name: 'Kodu', lat, lon } );

	}

}

// the start place: PLACES[ i ], or -1 = where the player left off (src/last-spot.js), the default as soon as there is such a place
const lastSpot = () => readSpot( store.get( 'spot', null ), ( x, z ) => areaAt( x, z ).inside );
const placeName = i => PLACES[ i ] ? PLACES[ i ].name : 'Kus pooleli jäid';
const placeVec = p => { const { E, N } = toLest( p.lat, p.lon ); return toWorld( E, N ); };

// ---------- settings ----------
const isTouch = matchMedia( '(pointer: coarse)' ).matches;
const S = {
	car: store.get( 'car', 'rally' ),
	// driver aids. Default everywhere (6 Dec 2026, late): DEFAULT_AID (ABS on, the rest off, automatic box) with the arcade model.
	// Version 4 of the setting moved everyone onto that default once (3: steering help partial, 2: Pro). A signed-in player's own
	// choice is kept on the account (prefsSync) and comes back on every device.
	aid: store.get( 'aidv', 0 ) >= 4 ? store.get( 'aid', { ...DEFAULT_AID } ) : { ...DEFAULT_AID },
	// driving model (Dec 2026, Martin: a switch to compare): 'arcade' (the new drift-friendly model, the default) or 'drive'
	model: 'arcade', // the arcade model only; the switch is gone from settings (Martin, 20 Dec 2026)
	place: lastSpot() ? - 1 : 0, // -1 where the player left off, else PLACES[ i ]; a new player opens at Kristiine
	// graphics: 'auto' (the governor picks and moves the tier, quality.js) or a tier 0..4 fixed by hand
	gfx: store.get( 'gfx', 'auto' ),
	detail: 2, // the tier in use (set below)
	cam: store.get( 'camv', 0 ), // the camera last used (CAMS index; Lähedal is index 5, Eriti lähedal 7)
	rpPhone: store.get( 'rpPhone2', 'tall' ), // how the bystander of the replay's camera "Telefon" holds the phone: tall | wide
	rpFrame: store.get( 'rpFrame', 'full' ), // the replay's frame: full | tall (9:16) | wide (16:9)
	seat: store.get( 'seat', {} ), // the cockpit view's seat per car: [ up, forward ] in metres (seatMove)
	cfov: store.get( 'cfov', 62 ), // the cockpit view's field of view (vertical degrees)
	tilt: store.get( 'tilt', 1 ), // the chase camera's lean in a turn: 1 into the turn (11 Dec 2026), 0 off
	rush: store.get( 'rush', 1 ), // camera speed effects: 0 off, 1 light, 2 strong
	dof: store.get( 'dof', 1 ), // the distance a touch soft, as through a lens (Ultra only, src/ultra.js): 0 off, 1 light, 2 strong
	susp: store.get( 'susp', 1 ), // body motion on the suspension (bodymotion.js): 0 stiff, 1 medium, 2 soft
	muted: false,
	sfx: store.get( 'sfx', 1 ),
	music: store.get( 'music', 0.5 ),
	colors: store.get( 'colors', {} ),
	height: store.get( 'height', 0 ),
	rims: store.get( 'rims', {} ),
	aero: store.get( 'aero', {} ), // aero parts per car: { splitter: 1, discs | dslot | dring: 1 } (tuning.js AERO)
	look: store.get( 'look', {} ), // special paint, wrap and sticker per car: 'gold.topo.gull' (car-look.js)
	wheels: store.get( 'wheels', {} ), // tuning shop wheel per car (wheels.js id; none = the car's own)
	stance: store.get( 'stance', {} ), // per car [ rim size, tyre width, track, camber ] steps (wheels.js)
	engine: store.get( 'engine', {} ), // engine parts per car: the stage (1..3) of each kind on, { turbo: 2, brakes: 1 } (tuning.js ENGINE)
	// engine sound: 'synth' (the engine model in public/engine-worklet.js, the default since 9 Dec 2026: key engsnd3 moved
	// everyone onto it once) or 'rec' (the old recorded loops). turbo: how loud the turbo is, 0 quiet / 1 normal / 2 loud
	engsnd: store.get( 'engsnd3', 'synth' ),
	turbo: store.get( 'turbosnd', 1 ),
	tacho: store.get( 'tacho', 0 ),
	// frame limit: 'auto' (pacing.js: an even share of the screen's refresh, 120 on a 240 Hz screen, lower when the frames
	// do not fit), 0 (none), 120 or 60. fpsv 2 (8 Dec 2026) moved every device onto 'auto' once (phones had a fixed 60 since fpsv 1,
	// desktops none: a 240 Hz screen without variable refresh showed frames of 2, 3 and 4 refreshes in turn).
	fps: store.get( 'fpsv', 0 ) < 2 ? 'auto' : store.get( 'fps', 'auto' ),
	tune: store.get( 'tune', {} ), // the player's car setups, per car id (carsetup.js)
};
// the button map (src/controls.js): the device's own, else the cookie's; a change goes to the account (prefsChanged)
CTL.initControls( { store, onChange: () => prefsChanged() } );
var ctlUI = initCtlUI( { t, toast: m => toast( m ), padKind: () => CTL.padKind( navigator.getGamepads ? CTL.pickPad( navigator.getGamepads() ) : null ) } );
// Where this device starts: the tier it settled on last time, else a guess from the graphics chip's name.
const GPU = gpuName();
if ( S.gfx !== 'auto' && ! TIERS[ S.gfx ] ) S.gfx = 'auto';
// (gfxv 1, 7 Dec 2026: every device forgets the tier and the ceiling it had settled on, once. Until then one slow
// 1.5 s window, e.g. the loading after a trip across the map, was enough to step a tier down and to keep the tier
// above as out of reach for a week: a desktop with a real graphics card had ended up on Kerge.)
if ( store.get( 'gfxv', 0 ) < 1 ) { store.set( 'gfxtier', null ); store.set( 'gfxceil', null ); store.set( 'gfxv', 1 ); }
{ const kept = store.get( 'gfxtier', null ); S.detail = S.gfx !== 'auto' ? S.gfx : TIERS[ kept ] ? kept : guessTier( GPU, isTouch ); }
if ( isTouch && TIERS[ S.detail ] && TIERS[ S.detail ].ultra ) S.detail = S.gfx = 4; // Ultra is for computers (a setting carried over from one)
// the old on/off sound switch became two levels (game sound, music): "off" there means both at zero
if ( store.get( 'muted', false ) ) { S.sfx = 0; S.music = 0; store.set( 'sfx', 0 ); store.set( 'music', 0 ); store.set( 'muted', false ); }
if ( store.get( 'fpsv', 0 ) < 2 ) { store.set( 'fps', 'auto' ); store.set( 'fpsv', 2 ); }
// ?vr (src/vr.js, .claude/rules/vr.md): the trial of a headset. The scene goes straight to the target on every level, as on phones (the look pass
// is a screen's), with MSAA; the level is held: Kerge in the headset alone, Kõrge from a computer, ?vr=0..4 by hand. Nothing of it is stored.
const VR_ASK = /[?&]vr(?:=(\d))?(?=&|$)/.exec( location.search ), QUEST = /OculusBrowser|Quest \d/.test( navigator.userAgent );
let vr = null;
if ( VR_ASK ) { for ( const q of TIERS ) { q.lite = true; q.aa = true; } S.gfx = S.detail = VR_ASK[ 1 ] ? Math.min( 4, + VR_ASK[ 1 ] ) : QUEST ? 2 : 3; S.car = 'touring'; }
// off-road (src/offroad.js, src/vanaka.js, .claude/rules/offroad.md): loaded beside the start; offFail = it did not come and the city goes on without it
const OFF_BOARD = 'off.vanaka', OFF_MOTO = 'off.vanaka-moto', OFF_AT = [ - 3040, 5080 ], OFF_START = [ - 3174, 5036, 2.29 ], OFF_END = [ - 2912, 5186 ];
let offFail = false;
let vanaka = null, offroad = null;
const pacer = new Pacer();
pacer.setLimit( S.fps );
telemetry.pace = () => 'p' + Math.round( pacer.fps ) + ( gpuTimer.ok ? ' g' + gpuTimer.median().toFixed( 1 ) : '' ) + ' r' + pr.toFixed( 2 ) + ' t' + S.detail;
telemetry.spent = () => spentLine(); // its own event 'fpsx' (a 60-character blob cut the stage list short)
if ( ! CAR_SPECS.find( c => c.id === S.car ) ) S.car = 'rally';
// ---- Tallinn badges unlock cars (src/badges.js). The count lives in the game (found tokens, synced with the account) ----
let gameRef = null; // set once the Game exists
const tokensAll = () => TLN_N, tokenSet = () => gameRef ? gameRef.found.tokens : store.get( 'tokens2', [] );
const tokensFound = () => tlnCount( tokenSet() ); // Tallinn's own; Keila's and Paldiski's are counted apart (badges.js TOWNS)
setTownTokens( tokenSet );
// XP (src/xp.js): every drive earns it; levels open the XP cars (badges.js XP_UNLOCKS) and titles
// the player in the top bar: avatar, name, level and title, the bar to the next level
function paintPlayer() {

	$( 'ux-name' ).textContent = account.user || t( 'Külaline' );
	$( 'ux-title' ).textContent = `${t( 'Level' )} ${xp.level}`; // the title stays on the career page only (Martin, 15 Dec 2026)
	$( 'ux-av' ).innerHTML = avatarSVG( avatarOf( account.user, store ) );

}

// A new player starts with four cars and the rest of the old garage comes in the first levels (badges.js EARLY); whoever
// played before 7 Dec 2026 keeps everything (decided once per device; an account reset makes the device new again)
{ let st = store.get( 'starter', null ); if ( st === null ) { st = store.get( 'played', false ) ? 'legacy' : 'new'; store.set( 'starter', st ); } setNewPlayer( st === 'new' ); }
let streak = null; // src/streak.js: the daily streak's strip and card (set with the hub)
let hub = null; // src/hub.js: the home tiles, the career screen and the results screen (set once the Game exists)
const xp = new Ledger( store, { gain: ( n, label, kind ) => { xpGain( n, label ); hub && hub.runGain( n, label, kind ); }, level: L => xpLevelUp( L ), changed: () => xpChanged() } );
// secret cars (src/secret.js): what this device has found, read from the store until the Secrets object takes over
setSecretCheck( id => ( store.get( 'secret1', [] ) || [] ).includes( id ) );
// Polt's cars (badges.js POLT_CARS) open with the courier level, which the store keeps (career.js poltState)
setRescueDone( site => ( ( store.get( 'resc', null ) || {} ).n || {} )[ site ] || 0 ); // src/rescue-core.js RescueBook
setPoltLevel( () => ( store.get( 'polt', null ) || {} ).lvl || 0 );
// the daily streak's cars (src/streak-core.js) open from the furthest day the account reached; the last answer is kept with the session
setStreakDays( () => account.user && account.streak ? account.streak.hi : 0 ); setGiftDays( () => account.user && account.streak ? account.streak.hi : 0 );
// the full garage bought once (account.paid, see "Paid unlock" in .claude/rules/backend.md) opens every car but the secret ones
// the XP curve got slower on 15 Dec 2026: a car a player had already opened by level under the old curve stays open
// (store 'xpkeep': the level reached then, taken once on this device)
if ( store.get( 'xpkeep', null ) === null ) store.set( 'xpkeep', levelOfV1( xp.total ) );
const xpKeep = store.get( 'xpkeep', 1 ) || 1;
const carOpen = id => ( account.paid && ! isHidden( id ) ) || isOpen( id, tokensFound(), tokensAll(), Math.max( xp.level, xpKeep ) );
// ---- tuning (src/tuning.js, .claude/rules/tuning.md): a part opens once and fits every car ----
// parts won in the game are kept in the store (`parts`: none can be won before stage 2); ?tuneall opens every part, to look
const partsOwned = new Set( store.get( 'parts', [] ) ), TUNE_ALL = new URLSearchParams( location.search ).has( 'tuneall' );
for ( const k in PART_NOW ) if ( partsOwned.has( k ) ) partsOwned.add( PART_NOW[ k ] ); // a crate found when it held a wing
const wheelIsOpen = id => wheelOpen( id, xp.level, partsOwned, TUNE_ALL );
const stanceOf = id => S.stance[ id ] || [ 1, 0, 0, 0 ];
let iceAsked = null, iceRun = null, studLoan = false; // studded tyres lent at a slippery track (iceTick): on the car until it leaves the place, never saved
const wheelOf = id => { if ( studLoan && id === S.car ) return 'stud'; const w = S.wheels[ id ]; return w && WHEEL_DATA[ w ] && wheelIsOpen( w ) ? w : null; };
// the looks (car-look.js), gifts of the daily streak: what of a car's look is open; glPeek: a locked one looked at on the turntable car
const LOOK_KIND = [ 'paint', 'wrap', 'sticker' ], lookIsOpen = ( i, id ) => TUNE_ALL || giftOpen( LOOK_KIND[ i ], id );
const lookNow = id => NO_LOOK.has( id ) ? '' : lookCode( lookOf( S.look[ id ] ).map( ( v, i ) => v && lookIsOpen( i, v ) ? v : '' ) );
let glPeek = null;
const lookWith = ( id, i, v ) => { const L = lookOf( lookNow( id ) ); L[ i ] = v; return lookCode( L ); };
function fitLook( c ) { if ( c.setLook ) c.setLook( glPeek && c === showCar && c.id === S.car ? lookWith( c.id, ...glPeek ) : lookNow( c.id ) ); }
const aeroIsOpen = id => aeroOpen( id, xp.level, partsOwned, TUNE_ALL );
// the aero parts a car has on: open ones; gaPeek: a locked one looked at on the turntable car
const aeroOf = id => { const o = {}; for ( const k in S.aero[ id ] || {} ) if ( AERO_UNLOCKS[ k ] && aeroIsOpen( k ) && aeroFits( id, k ) ) o[ k ] = 1; return o; };
let gaPeek = null;
// every part on a car that changes its driving (tuning.js PART_FX): the aero and the engine parts; the drive gets tunedSpec
const fittedParts = id => [ ...Object.keys( aeroOf( id ) ), ...Object.entries( engineOf( id ) ).map( ( [ k, n ] ) => k + n ) ];
// the engine parts a car has on: { kind: stage }, the open ones; gePeek: a locked part looked at on the turntable car
const engineIsOpen = id => engineOpen( id, xp.level, partsOwned, TUNE_ALL );
const engineOf = id => { const o = {}, e = S.engine[ id ]; if ( e && carEngine( id ) ) for ( const { kind } of ENGINE ) if ( e[ kind ] && engineIsOpen( kind + e[ kind ] ) ) o[ kind ] = e[ kind ]; return o; };
let gePeek = null;
const partKind = p => p.slice( 0, - 1 ), partStage = p => + p.slice( - 1 );
// the car's index with its parts on (20 Dec 2026): the factory one (pi-data.js) plus each fitted part's points, measured
// one part at a time in the physics (scripts/pi/parts.mjs -> pi-parts.js); a sum, close but not exact. Boards get it too.
const partPi = ( id, p ) => ( PART_PI[ id ] && PART_PI[ id ][ fxId( p ) ] ) || 0;
const tunedPi = id => stockPi( id ) ? stockPi( id ) + fittedParts( id ).reduce( ( a, p ) => a + partPi( id, p ), 0 ) : 0;
usePi( tunedPi );
// a tile's effect line: the points on the car in view first, then what the part does
const fxLine = ( b, vid, id ) => { const e = b.querySelector( 'small.fx' ); if ( e ) { const n = partPi( vid, id ); e.textContent = ( n ? `+${ n } PI\n` : '' ) + fxText( id, t ); } };
// what the drive gets: the tuned car, and whether it stands on studs (the Ice Stud wheel; they count on ice only, vehicle.js STUD_GRIP)
const driveSpec = id => { const s = tunedSpec( specOf( id ), fittedParts( id ) ); return wheelOf( id ) === 'stud' ? { ...s, studs: true } : s; };
function respec() { if ( vehicle.spec && vehicle.spec.id === S.car ) vehicle.setSpec( driveSpec( S.car ) ); }
let gwPeek = null; // a locked wheel looked at on the turntable car (never saved, never driven)
// its price as the server words it ('' = nothing for sale: the button is never drawn)
let payPrice = '';
if ( ! carOpen( S.car ) ) S.car = isNewPlayer() ? STARTERS[ 0 ] : 'rally';
// the garage can show a locked car (look, don't drive): gview is that car, otherwise the garage shows the car you drive
let gview = null;
const viewId = () => gview || S.car;
if ( ! S.aid || typeof S.aid !== 'object' || ! [ 'auto', 'semi', 'manual' ].includes( S.aid.box ) ) S.aid = { ...DEFAULT_AID };
S.model = 'arcade';
store.set( 'aidv', 4 ); store.set( 'aid', S.aid ); store.set( 'model', S.model );
const specOf = id => CAR_SPECS.find( c => c.id === id );

// the menus are sized in rem: the root font follows the window, so one layout fits a phone, a monitor and an ultrawide
function fitUI() {

	const W = innerWidth, H = innerHeight, b = document.body;
	const narrow = W <= 760 || ( H > W && W <= 1100 ), short = ! narrow && H <= 520;
	let rem = Math.max( 12, Math.min( 24, Math.min( H / 58, W / 80 ) ) );
	if ( short ) rem = 12.5;
	if ( narrow ) rem = Math.max( 13.5, Math.min( 16.5, W / 26 ) );
	document.documentElement.style.fontSize = rem.toFixed( 2 ) + 'px';
	b.classList.toggle( 'nrw', narrow ); b.classList.toggle( 'short', short );

}

addEventListener( 'resize', fitUI );
fitUI();


// ---------- renderer / scene ----------
// The canvas' own MSAA only where the scene is drawn straight to it (the light tiers): the full look draws into its own
// 4x MSAA target and puts one quad on the canvas, where a second MSAA buffer was 7 M samples x 4 of memory for nothing.
let renderer;
try { renderer = new THREE.WebGLRenderer( { canvas: $( 'c' ), antialias: TIERS[ S.detail ].aa && TIERS[ S.detail ].lite, stencil: true, powerPreference: 'high-performance' } ); } catch ( e ) {

	// no context: most of all Chrome's block after a second loss (src/gl-guard.js); the game cannot start, so the rest of this file does not run
	glWait( ( what, why, n ) => { track( 'gl', what, why, n, 0 ); telemetry.flush(); }, isTouch );
	throw e;

}
const gapSeen = { ms: 0, at: 0 }; // the last long gap between two frames, for the 'gl' event
// A shader program is kept for the whole session (25 Dec 2026). three.js deletes a program when the last material that uses it is disposed: the
// game's own parked cars come and go five at a time, and whenever the last one left, their programs went with it. The next car compiled them
// again (off the frame) and DREW them for the first time again, which on Windows is where the driver does its own compiling: 0.1..0.7 s with the
// picture standing, a dozen times in the long benchmark drive (of 94 programs made in one run, some 60 had existed before). One more use is
// counted on every program as it is made, so its count never falls to nothing. Their number is bounded by the kinds of material in the game.
{ const arr = renderer.info.programs; if ( arr ) { const push = arr.push; arr.push = function ( p ) { if ( p && p.usedTimes > 0 ) p.usedTimes ++; return push.apply( this, arguments ); }; } }
// A change of level makes every program anew (another target, shadows): the ones no material uses any more would stay for good. They go then.
function dropIdlePrograms() {

	const arr = renderer.info.programs; if ( ! arr ) return;
	for ( let i = arr.length - 1; i >= 0; i -- ) { const p = arr[ i ]; if ( p.usedTimes === 1 ) { p.usedTimes = 0; arr[ i ] = arr[ arr.length - 1 ]; arr.pop(); try { p.destroy(); } catch { /* */ } } } // (as three.js releaseProgram does)

}
const texBytes = canvasAsBytes( renderer ); // canvases to sRGB textures as bytes on Direct3D (src/tex-bytes.js: 50..800 ms a canvas in the graphics process otherwise)
const gpuTimer = new GpuTimer( renderer.getContext() );
// The graphics context can go (24 Dec 2026, Martin's desktop, RTX 4060 at 5120 x 1305, twice at the start of the long benchmark: a white picture with
// the HUD over it at 240 FPS, nothing drawn, for hours). three.js stops drawing and the game knew nothing. Now: an event with what was going on, a
// notice, and one reload of the page (a second loss within two minutes leaves the notice up with a button, no loop). Cause not found yet: read the
// 'gl' events (performance.md, "The graphics context was lost").
renderer.domElement.addEventListener( 'webglcontextlost', e => {

	let last = 0; try { last = + sessionStorage.getItem( 'tr-gl-lost' ) || 0; sessionStorage.setItem( 'tr-gl-lost', Date.now() ); } catch { /* private mode */ }
	const again = Date.now() - last < 120000;
	let st = '', more = ''; try { st = ( bench.on ? 'bench ' + bench.state + ' ' + Math.round( bench.s || 0 ) + 'm' : 'game' ) + ' t' + S.detail + ' ' + innerWidth + 'x' + innerHeight + ' p' + renderer.info.programs.length + ' g' + renderer.info.memory.geometries + ' x' + renderer.info.memory.textures + ' f' + facades.held().join( '/' ); } catch { /* lost before the game was up */ }
	// (25 Dec 2026) blob10: place, km/h, the GPU's ms, the last long gap and how long ago, replay / menu / hidden, compiles going, the browser's words
	try { const p = vehicle.pos, rs = revealStats(); more = `${ Math.round( p.x ) },${ Math.round( p.z ) } ${ Math.round( Math.abs( vehicle.speed ) * 3.6 ) }kmh g${ gpuTimer.ok ? gpuTimer.median().toFixed( 1 ) : '-' } gap${ Math.round( gapSeen.ms ) }@${ gapSeen.at ? Math.round( ( performance.now() - gapSeen.at ) / 1000 ) : '-' }s w${ rs[ 2 ] } dpr${ devicePixelRatio }${ replay ? ' replay' : '' }${ inMenu ? ' menu' : '' }${ document.hidden ? ' hidden' : '' }${ document.hasFocus() ? '' : ' nofocus' } `; } catch { /* the same */ }
	track( 'gl', 'lost', st, Math.round( performance.now() / 1000 ), again ? 1 : 0, more + '| ' + ( e.statusMessage || '' ) ); telemetry.flush();
	glNotice( again ? t( 'Graafika katkes teist korda.' ) : t( 'Graafika katkes. Laen mängu uuesti.' ), again );
	if ( ! again ) setTimeout( () => location.reload(), 1500 );

} );
renderer.setSize( innerWidth, innerHeight );
renderer.outputColorSpace = THREE.SRGBColorSpace;
// Only the light (phone) path draws straight to the screen; there the materials' own tone curve is the same ACES fit the
// post pass uses (three's ACESFilmic multiplies by exposure / 0.6). Into the float target three applies no tone curve.
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.6 * 1.22; // = the post pass's EXPOSURE (visual target, 11 Dec 2026)
renderer.debug.checkShaderErrors = location.hostname === 'localhost'; // (three logs from the driver for every program, each a wait on the frame; 127.0.0.1 measures as live)
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.autoClear = false;

const scene = new THREE.Scene();
// A summer day at noon: the sun nearly overhead, deep blue sky, fair-weather clouds, light summer haze over the far city.
const HORIZON = new THREE.Color( 0xb4d0ee ); // a lighter, bluer horizon and haze (visual target, 11 Dec 2026)
scene.background = HORIZON;
scene.fog = new THREE.Fog( HORIZON, 260, 1250 ); // haze from 260 m (visual target, 11 Dec 2026; the tier sets it)
const hemi = new THREE.HemisphereLight( 0xb4cdec, 0x6a6556, 0.95 ); // blue sky above, warm bounce from the ground below
scene.add( hemi );
const SUN_DIR = new THREE.Vector3( - 0.3, 0.9, 0.32 ).normalize(); // midsummer noon in Tallinn: about 53 deg up, from the south
const SKY_SUN = SUN_DIR.clone();
const sun = new THREE.DirectionalLight( 0xfff3e2, 2.5 );
sun.position.copy( SUN_DIR ).multiplyScalar( 300 ); // its direction from the start: placeSun runs only with shadows on, and without them (phones, weak laptops) the sun stood straight overhead and no wall in the city was lit (22 Dec 2026)
sun.castShadow = true;
sun.shadow.intensity = 0.8; // crisp noon shadows: under the car, in the wheel arches, under trees
sun.shadow.bias = - 0.0006;
sun.shadow.normalBias = 0.12; // enough to keep acne (dotted walls) off the flat-shaded buildings
// The shadow map is kept between frames (8 Dec 2026): drawn again only when the car has moved 6 m, after 0.75 s, or when
// new scenery came in (shadowCache, updateShadows). Drawing every building and tree into it every frame was the costliest
// pass of the frame. The player's car is not in it: its shadow is projected (carshadow.js).
sun.shadow.autoUpdate = false;
scene.add( sun, sun.target );

// sky dome: horizon haze, blue zenith, a soft sun glow and drifting fair-weather clouds (all in the shader, no textures)
const sky = new THREE.Mesh( new THREE.SphereGeometry( 3000, 32, 16 ), new THREE.ShaderMaterial( {
	side: THREE.BackSide, depthWrite: false, fog: false,
	uniforms: { uSun: { value: SKY_SUN }, uHor: { value: HORIZON }, uZen: { value: new THREE.Color( 0x2a70cc ) }, uTime: { value: 0 } },
	vertexShader: 'varying vec3 vD; void main(){ vD = normalize( position ); vec4 p = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); gl_Position = p.xyww; }',
	fragmentShader: `uniform vec3 uSun, uHor, uZen; uniform float uTime; varying vec3 vD;
		${ AER_OFF ? '' : AER_TINT }
		${ HORIZON_GLSL }
		float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
		float noise( vec2 p ) {
			vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
			return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
		}
		float fbm( vec2 p ) { float v = 0.0, a = 0.5; for ( int i = 0; i < 5; i ++ ) { v += a * noise( p ); p = p * 2.03 + vec2( 1.7, 9.2 ); a *= 0.5; } return v; }
		void main(){
			float h = max( vD.y, 0.0 );
			vec3 c = mix( uHor, uZen, pow( h, 0.38 ) );
			// noon: a bright milky band of haze along the horizon, all round
			float sh = 0.0;
			c = mix( c, vec3( 0.88, 0.92, 0.96 ), ( 1.0 - smoothstep( 0.0, 0.05, h ) ) * 0.35 );
			c = mix( c, uHor * 0.92, smoothstep( 0.0, -0.08, vD.y ) );
			c = hzPaint( c, vD, uHor ); // the real land, sea and silhouettes to the horizon (src/horizon.js)
			${ AER_OFF ? '' : '// the haze round the horizon takes the same tint as the streets\' haze (aerial.js), so the two meet without a seam\n\t\t\tc *= mix( aerTint( vD ), vec3( 1.0 ), smoothstep( 0.0, 0.18, abs( vD.y ) ) );' }
			float s = max( dot( vD, uSun ), 0.0 );
			// clouds on a flat layer high above: project the view ray onto it
			if ( vD.y > 0.02 ) {
				vec2 uv = vD.xz / ( vD.y + 0.12 ) * 1.6 + vec2( uTime * 0.006, uTime * 0.0025 );
				float n = fbm( uv );
				float cov = smoothstep( 0.48, 0.72, n );
				float thick = smoothstep( 0.5, 0.9, n );
				vec3 cc = mix( vec3( 1.0, 1.0, 0.99 ), vec3( 0.72, 0.76, 0.82 ), thick * 0.55 ); // sunlit tops, grey-blue bellies
				cc += vec3( 1.0, 0.78, 0.48 ) * pow( sh, 5.0 ) * 0.4 * ( 1.0 - thick );
				c = mix( c, cc, cov * smoothstep( 0.02, 0.22, vD.y ) * 0.75 );
			}
			c += vec3( 1.0, 0.97, 0.9 ) * ( pow( s, 900.0 ) * 10.0 + pow( s, 30.0 ) * 0.45 + pow( s, 5.0 ) * 0.1 );
			gl_FragColor = vec4( c, 1.0 );
			#include <tonemapping_fragment>
			#include <colorspace_fragment>
		}`,
} ) );
sky.renderOrder = - 10;
sky.frustumCulled = false;
sky.layers.set( 2 );
if ( VR_ASK ) sky.layers.enable( 0 ); // (three.js keeps layer 2 for the right eye: the left one had no sky)
scene.add( sky );

const camera = new THREE.PerspectiveCamera( 55, innerWidth / innerHeight, 0.3, 4000 );
let cineFog = null; // the fog before a viewpoint's own shot
const _cineO = new THREE.Vector3(), _cineD = new THREE.Vector3(); // the viewpoint shot
camera.layers.enable( 2 );

// ---------- the look: full resolution, 4x MSAA, filmic tone curve, a light summer grade ----------
// stencil: the car's projected shadow (carshadow.js), used inside the pass only. Never resolve depth or stencil out of
// the multisampled target (9 Dec 2026, Martin's RTX 4060 at 5120 x 1440): three.js blits them by default, and the blit
// of a multisampled stencil took the scene pass from ~11 to ~53 ms of GPU time. The post pass reads the colour only.
const lookRT = new THREE.WebGLRenderTarget( 1, 1, { type: THREE.HalfFloatType, samples: TIERS[ S.detail ].msaa || 4, stencilBuffer: true, resolveDepthBuffer: false, resolveStencilBuffer: false } );
const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera( - 1, 1, 1, - 1, 0, 1 );
// the tone curve and the grade; `ultra`: with the occlusion and the bloom of src/ultra.js mixed in before the curve
// (the frame's stretch, its edges and the streaks of speed: src/lookfx.js, 22 Dec 2026)
const lookFx = new LookFx( THREE );
// The load ladder (src/ladder.js, 22 Dec 2026): in a heavy place these are set aside one by one, lightest loss first, and
// given back when there is room. None rebuilds geometry, compiles a shader or resizes a target. `hold` events tell which.
const ladder = new Ladder( [
	// the kept shadow map is drawn again after a longer step and a longer wait (its pass draws every caster once more)
	{ name: 'shadow', can: () => sun.castShadow, on: () => { shadowCache.slow = 1.8; }, off: () => { shadowCache.slow = 1; } },
	// the city in the paint: a side of the cube half as often (carenv.js; it also times itself, by its JS alone)
	{ name: 'env', can: () => carEnv.mode === 2, on: () => { carEnv.slow = 2; }, off: () => { carEnv.slow = 1; } },
	// half the city cars: no new one comes while more stand than that, the ones there leave as the car drives on
	{ name: 'cars', can: () => TIERS[ S.detail ].cityCars > 1, on: () => { cityCars.max = Math.ceil( TIERS[ S.detail ].cityCars / 2 ); }, off: () => { cityCars.max = TIERS[ S.detail ].cityCars; } },
	// the detailed tree models nearer and fewer (the far cards stand in, as on the tier below)
	{ name: 'trees', can: () => TIERS[ S.detail ].foliage[ 1 ] > 0, on: () => { const f = TIERS[ S.detail ].foliage; world.foliage.setDetail( f[ 0 ] * 0.7, Math.round( f[ 1 ] * 0.6 ) ); }, off: () => { const f = TIERS[ S.detail ].foliage; world.foliage.setDetail( f[ 0 ], f[ 1 ] ); } },
], ( name, on, med ) => track( 'hold', name, ( on ? 'on' : 'off' ) + ' j' + med.toFixed( 1 ), Math.round( fpsAvg ), 0 ) );
let ladT = 0, pauseDrawT = 0;
// A long session's health, every two minutes of a tab in view (22 Dec 2026; Martin: fine at first, stutters badly after some
// twenty minutes, "does the browser's memory fill up?"). Event `mem`: a = JS heap MB (Chrome only, else 0), b = g<geometries>
// t<textures> p<programs> c<draw calls of the last frame> o<objects in the scene> d<DOM nodes> f<photo pages>/<MB of them>, n = minutes since the page
// loaded, v = the tier. Headless, Kerge: all of these stand still over 10 minutes paused and over two benchmark laps.
setInterval( () => {

	if ( ! started || document.visibilityState === 'hidden' ) return;
	let o = 0; scene.traverse( () => { o ++; } );
	const m = renderer.info.memory, h = performance.memory ? Math.round( performance.memory.usedJSHeapSize / 1048576 ) : 0;
	track( 'mem', String( h ), `g${ m.geometries } t${ m.textures } p${ renderer.info.programs.length } c${ renderer.info.render.calls } o${ o } d${ document.getElementsByTagName( '*' ).length }${ roads.bakeStore ? ` b${ roads.bakeStore.hit }/${ roads.bakeStore.miss }/${ roads.bakeStore.err }` : '' }${ ( f => ` f${ f[ 0 ] }/${ f[ 1 ] }` )( facades.held() ) }${ paused ? ' P' : '' }`, Math.round( performance.now() / 60000 ), S.detail );

}, 120000 );
const postFrag = ultra => `uniform sampler2D tSrc; varying vec2 vUv;
		${ LOOK_GLSL }
		${ ultra ? 'uniform sampler2D tAO, tB4, tB8, tSoft, tDepth; uniform float uBloom; uniform vec4 uDof;' : '' }
		// ACES fitted (Hill): the filmic roll-off of the PS3/X360-era games, punchy mids, soft highlights
		vec3 aces( vec3 c ) {
			c = mat3( 0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777 ) * c;
			c = ( c * ( c + 0.0245786 ) - 0.000090537 ) / ( c * ( 0.983729 * c + 0.4329510 ) + 0.238081 );
			return mat3( 1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602 ) * c;
		}
		vec3 srgb( vec3 c ) { return mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) ); }
		void main(){
			// the frame (stretched sharply when the scaler drew it smaller), its stair steps smoothed, the streaks of speed
			vec3 h = streak( smoothEdge( frame( vUv ), vUv ), vUv );
			${ ultra ? `// Ultra, the distance through a lens (Seaded > Kauguse hägu): what stands far behind the car takes some of the frame's
			// soft copy (a quarter of the size, blurred: src/ultra.js), more the further it is; the sky and all that is near stay sharp
			if ( uDof.z > 0.0 ) {
				float zd = texture2D( tDepth, vUv ).x;
				if ( zd < 0.999999 ) h = mix( h, texture2D( tSoft, vUv ).rgb, uDof.z * smoothstep( uDof.x, uDof.x + uDof.y, uDof.w / ( 1.0 - zd * ( 1.0 - uDof.w / 4000.0 ) ) ) * lkCar( vUv ) );
			}` : '' }
			${ ultra ? '// Ultra (src/ultra.js): the occlusion darkens, the bloom adds, both before the tone curve\n\t\t\th = h * texture2D( tAO, vUv ).r + ( texture2D( tB4, vUv ).rgb * 0.6 + texture2D( tB8, vUv ).rgb ) * uBloom;' : '' }
			vec3 c = aces( max( h, 0.0 ) * 1.22 ); // exposure: the Nano Banana targets (11 Dec 2026) were ~25 % brighter overall
			// summer grade: a little more colour, shade a touch cool (sky light), sun a touch warm
			float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
			c = mix( vec3( l ), c, 1.05 );
			// shade nearly neutral (it read blue on asphalt), sun warm: the targets' asphalt is a warm neutral grey
			c *= mix( vec3( 0.99, 0.995, 1.01 ), vec3( 1.02, 1.0, 0.975 ), smoothstep( 0.1, 0.7, l ) );
			c = srgb( clamp( c, 0.0, 1.0 ) );
			vec2 q = vUv - 0.5; c *= 1.0 - dot( q, q ) * 0.22;
			gl_FragColor = vec4( c, 1.0 );
		}`;
const postMat = new THREE.ShaderMaterial( {
	depthTest: false, depthWrite: false,
	uniforms: { tSrc: { value: lookRT.texture }, uRush: { value: 0 }, uSrc: lookFx.uSrc, uFlow: lookFx.uFlow, uKeep: lookFx.uKeep },
	vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
	fragmentShader: postFrag( false ),
} );
// Ultra: made when the level is first chosen (applyDetail)
let ultra = null, ultraOn = false, ultraMat = null;
function ultraSetup() {

	if ( ultra ) return;
	ultra = new Ultra( renderer );
	ultraMat = new THREE.ShaderMaterial( { depthTest: false, depthWrite: false, vertexShader: postMat.vertexShader, fragmentShader: postFrag( true ),
		uniforms: { tSrc: { value: null }, uSrc: { value: new THREE.Vector4( 1, 1, 0, 0 ) }, uFlow: lookFx.uFlow, uKeep: lookFx.uKeep, tAO: { value: null }, tB4: { value: null }, tB8: { value: null }, tSoft: { value: null }, tDepth: { value: null }, uDof: { value: new THREE.Vector4() }, uBloom: { value: 0 } } } );

}
{ const q = new THREE.Mesh( new THREE.PlaneGeometry( 2, 2 ), postMat ); q.frustumCulled = false; postScene.add( q ); }
// The post pass's own program was first linked on the first drawn frame of a drive (0.3 s on Martin's desktop, 25 Dec 2026: the menu is not drawn
// through it). Asked for ahead, as it will be drawn: to the screen (a program's key follows the target).
function warmPost() { const was = renderer.getRenderTarget(); try { renderer.setRenderTarget( null ); renderer.compileAsync( postScene, postCam ); } catch { /* */ } renderer.setRenderTarget( was ); }
warmPost();
const _db = new THREE.Vector2(), _lookCar = new THREE.Vector3();
// Light graphics (phones): no half-float target with 4x MSAA and no full-screen post pass, the costliest thing a phone
// GPU can be asked for (memory bandwidth). The scene goes straight to the canvas (its own MSAA resolves on the tile).
let lite = false, rs = 1; // rs: the scene's share of the canvas' size on the look tiers (setPR)
function setLite( on ) {

	if ( lite === on ) return;
	lite = on;
	telemetry.lite = on;
	if ( on ) lookRT.setSize( 1, 1 );

}

// the picture's size in CSS pixels when it is not the whole window (the replay's 9:16 / 16:9 frame); 0 = the window
let viewW = 0, viewH = 0, replay = null; // replay: the film that is open (further down, "replay")
function present( scn, cam ) {

	gpuTimer.begin();
	try { presentNow( scn, cam ); } finally { gpuTimer.end(); }

}

// The drone's lens: on with the drone's picture, off on the light tiers and with Seaded > Kauguse hägu off. Ultra's look target has
// its depth as a texture already; the other tiers' multisampled one gets one for as long as the lens is on (its depth is then
// resolved every frame, which the plain game never pays for: see the note at lookRT).
let drone = null, droneLens = null, droneFocus = 0, lensWas = false, droneFog = null; // droneFog: the haze as the tier set it, while a zoomed lens looks through it
const lensOn = () => ! lite && S.dof > 0 && !! drone && drone.on && drone.view;
function lensDepth( on ) {

	if ( on && ! droneLens ) droneLens = new DroneLens( renderer );
	if ( on && ! lensWas ) droneLens.reset();
	if ( on === lensWas || ultraOn ) { lensWas = on; return; }
	lensWas = on;
	lookRT.depthTexture = on ? droneLens.depth : null; lookRT.resolveDepthBuffer = on;
	lookRT.dispose();

}

const drawn = { calls: 0, tris: 0 }; // draw calls and triangles of the last scene pass (the `dip` event)
function presentNow( scn, cam ) {

	if ( vr && vr.on ) { if ( scn === scene ) { vr.draw(); drawn.calls = renderer.info.render.calls; drawn.tris = renderer.info.render.triangles; } return; }

	if ( lite ) {

		renderer.setRenderTarget( null );
		renderer.clear();
		renderer.render( scn, cam );
		drawn.calls = renderer.info.render.calls; drawn.tris = renderer.info.render.triangles;
		return;

	}

	// the drone camera's lens (src/drone-lens.js) needs the frame's depth as a texture: only while its picture is on
	const lens = lensOn();
	lensDepth( lens );
	renderer.getDrawingBufferSize( _db );
	// the scene's own size: the canvas' on Ultra, else the scaler's share of it (`rs`; the pass stretches it, src/lookfx.js)
	const sk = ultraOn ? 1 : rs, sw = Math.max( 1, Math.round( _db.x * sk ) ), sh = Math.max( 1, Math.round( _db.y * sk ) );
	if ( lookRT.width !== sw || lookRT.height !== sh ) lookRT.setSize( sw, sh );
	lookFx.size( sw, sh, sk, ! ultraOn && lookRT.samples < 4 );
	renderer.setRenderTarget( lookRT );
	renderer.clear();
	renderer.render( scn, cam );
	drawn.calls = renderer.info.render.calls; drawn.tris = renderer.info.render.triangles; // the scene pass (the post pass resets the counters)
	const src = lens ? droneLens.render( lookRT, lookRT.depthTexture, cam, droneFocus, lensK( cam.fov, drone.following ) ) : lookRT;
	if ( ultraOn ) { ultra.dof = lens ? 0 : S.dof; ultra.render( src, cam, ultraMat, viewW || innerWidth, viewH || innerHeight ); return; } // (through the lens the distance is soft already)
	postMat.uniforms.tSrc.value = src.texture;
	renderer.setRenderTarget( null );
	renderer.setViewport( 0, 0, viewW || innerWidth, viewH || innerHeight );
	renderer.render( postScene, postCam );

}

// reflections for car paint and glass: the sky, the ground and what stands round the car (src/carenv.js)
const pmrem = new THREE.PMREMGenerator( renderer );
const carEnv = new CarEnv( renderer, sky, SUN_DIR );
const envTex = carEnv.texture;
hemi.layers.enable( REFL ); sun.layers.enable( REFL ); // the scene mode's cameras see only that layer: the lights must be on it
// while a side is drawn from the scene every far tree is its card (near the car the cards are dissolved for the models,
// which the cube does not draw)
const _fadeKeep = new THREE.Vector2();
const ENV_O = {
	scene, world: null, pos: null, dt: 0,
	get busy() { return sun.shadow.needsUpdate || renderer.shadowMap.needsUpdate; },
	pre() { _fadeKeep.set( treeFade.near.z, treeFade.near.w ); treeFade.near.z = - 2; treeFade.near.w = - 1; },
	post() { treeFade.near.z = _fadeKeep.x; treeFade.near.w = _fadeKeep.y; },
	onOff( ms, peak ) { track( 'env', 'off', ms.toFixed( 2 ) + ' ' + peak.toFixed( 2 ) ); },
	onCost( ms, peak, rate ) { track( 'env', 'cost', ms.toFixed( 2 ) + ' ' + peak.toFixed( 2 ) + ' ' + Math.round( rate ) ); }, // once a session: what the scene mode costs on this machine
};
const studioEnv = pmrem.fromScene( new RoomEnvironment(), 0.03 ).texture;
// What the water mirrors: the sky alone, made once. With the car's map (carEnv) the sea showed the ring of houses and trees that stands round the car, with no
// parallax: a hall beside the quay lay as a grey slab with upright edges over the whole bay in its direction, and the slabs jumped as the ring was redrawn side by
// side (Martin, Kakumäe: "veepiir säbeleb", 24 Dec 2026). Below the horizon the map is the haze's colour, so a ripple that tips a ray down mirrors no ground.
const waterEnv = ( () => {

	const sc = new THREE.Scene(), sk = sky.clone();
	sk.material = sky.material.clone(); sk.material.defines = { ...( sky.material.defines || {} ), HZ_NONE: 1 }; sk.material.uniforms.uTime = sky.material.uniforms.uTime;
	sk.layers.set( 0 ); sk.scale.setScalar( 0.01 ); sc.add( sk );
	const fl = new THREE.Mesh( new THREE.PlaneGeometry( 200, 200 ), new THREE.MeshBasicMaterial( { color: HORIZON, fog: false } ) ); fl.rotation.x = - Math.PI / 2; fl.position.y = - 0.4; sc.add( fl );
	const tex = pmrem.fromScene( sc, 0, 0.1, 100 ).texture;
	sk.material.dispose(); fl.geometry.dispose(); fl.material.dispose();
	return tex;

} )();

function setEnv( car, env, k = 1 ) {

	car.root.traverse( o => { if ( o.isMesh && o.material && o.material.isMeshStandardMaterial ) { o.material.envMap = env; o.material.envMapIntensity = k * ( o.material.envMapIntensity || 1 ); o.material.needsUpdate = true; } } );

}

addEventListener( 'resize', () => {

	miniFW = 0;

	if ( replay ) { fitView(); return; }
	camera.aspect = innerWidth / innerHeight;
	camera.updateProjectionMatrix();
	showCam.aspect = innerWidth / innerHeight;
	showCam.updateProjectionMatrix();
	if ( showMirror ) { const q = isTouch ? 0.4 : 0.6; showMirror.getRenderTarget().setSize( Math.round( innerWidth * q ), Math.round( innerHeight * q ) ); }
	renderer.setSize( innerWidth, innerHeight );

} );

// ---------- boundary: a see-through grid wall along the border of the play area ----------
const wall = new THREE.Mesh( wallGeometry( THREE, 140 ), new THREE.ShaderMaterial( {
	transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
	uniforms: { uCar: { value: new THREE.Vector3() } },
	vertexShader: 'attribute float u; varying vec3 vW; varying float vU; void main(){ vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; vU = u; gl_Position = projectionMatrix * viewMatrix * w; }',
	fragmentShader: `uniform vec3 uCar; varying vec3 vW; varying float vU;
		void main(){
			float a = vU;
			vec2 g = vec2( a, vW.y ) / 4.0;
			vec2 d = abs( fract( g - 0.5 ) - 0.5 ) / fwidth( g );
			float line = 1.0 - min( min( d.x, d.y ), 1.0 );
			float near = 1.0 - smoothstep( 20.0, 170.0, distance( vW.xz, uCar.xz ) );
			float a2 = ( line * 0.75 + 0.07 ) * near;
			if ( a2 < 0.005 ) discard;
			gl_FragColor = vec4( 0.45, 0.85, 1.0, a2 );
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
		}`,
} ) );
wall.position.y = 20;
wall.frustumCulled = false;
wall.renderOrder = 8;
scene.add( wall );

// ---------- world, car ----------
const world = new World( scene );
// the far city beyond the loaded chunks (src/farcity.js): ground and blocks to the horizon on the upper tiers
const horizon = new Horizon( world ), skyline = new Skyline( scene ); // skyline: Oleviste, the TV tower, the chimney and the spires from kilometres away
Object.assign( sky.material.uniforms, horizon.uniforms );
const farCity = new FarCity( world, SKY_SUN );
scene.add( farCity.group );
// The sky follows the camera, its horizon with it. On the light tiers the haze ends at 560..850 m: from the ground that is a line, but from the
// drone the sea and land past it were a broad pale wall. Up there the drawn world is cut where the haze has eaten most of it and the sky's own map
// takes over at the same strength (horizon.js); it comes in between 10 and 30 m over the ground, and draws less than before.
function skyTo( dt ) {

	sky.position.copy( camera.position );
	const p = camera.position, lite = TIERS[ S.detail ].id < 3, F = scene.fog;
	const up = lite && horizon.on > 0.99 && ! inMenu && ! ( game.cine && game.cine.shot ) ? Math.min( 1, Math.max( 0, ( p.y - Math.max( 0, world.heightRaw( p.x, p.z ) ) - 10 ) / 20 ) ) : 0;
	const far = up > 0 ? 1 / ( 1 / 4000 + ( 1 / ( F.near + ( F.far - F.near ) * 0.7 ) - 1 / 4000 ) * up ) : 4000;
	if ( Math.abs( far - camera.far ) > 1 ) { camera.far = far; camera.updateProjectionMatrix(); }
	horizon.update( camera, lite, dt, up > 0.5 );
	skyline.update( camera, renderer.domElement.height, horizon.block, dt );

}
skyline.shown = id => id === 'teletorn' ? teletorn.tall.visible : landmarks.shows( id ); // a place's own model stands there
// with the far city drawn the haze reaches further: it fades kilometres of city instead of ending the world at 1.2 km
// (24 Dec 2026: its end from 4.6 to 9 km. The world is drawn to 4 km; the sky's own horizon goes on from there with the same haze, so nothing has to vanish first)
const FAR_FOG = [ 320, 9000 ];
farCity.onReady = () => { if ( TIERS[ S.detail ].id >= 3 ) { scene.fog.near = FAR_FOG[ 0 ]; scene.fog.far = FAR_FOG[ 1 ]; droneFog = null; } };
const vehicle = new Vehicle( world );
vehicle.setAssist( S.aid ); vehicle.model = S.model;
vehicle.tune = S.tune[ S.car ] || {};
world.onTreeFall = h => audio.play( 'treefall', Math.min( 1, 0.4 + h / 25 ) );
const roads = new Roads( world );
const BATCH = /[?&]batch=1\b/.test( location.search ) ? true : /[?&]batch=0\b/.test( location.search ) ? false : null;
roads.bakeStore = bakeStore( /[?&]nobake\b/.test( location.search ) ); // street chunks this device has built once come from its cache (src/bake.js); ?nobake turns it off
roads.env = waterEnv; // the sky alone, not the car's surroundings
const facades = new Facades( world );
facades.renderer = renderer; // photo pages go up a strip a frame (upload.js)
roads.names.renderer = renderer; // new street name plates are sent to the card piece by piece
const STREAMED = [ world.group, roads.group, facades.group ]; // groups whose children come and go with the map
roads.names.facades = facades;
roads.onPropFall = p => { audio.bang( p.type === 3 ? 0.8 : 0.45, p.type === 3 ? 'glass' : p.type === 10 ? 'hedge' : p.type === 11 ? 'stone' : p.type === 5 || ( p.type >= 7 && p.type <= 9 ) ? 'wood' : p.type === 6 ? 'plastic' : 'metal' ); rumble( 0.6, 0.4, 120 ); };
const skids = new Skids( scene );
const smoke = new Smoke( scene ); // white tyre smoke from hard slides (smoke.js)
const _tfx = { mark: 0, half: 0, lat: 0, smoke: 0, squeal: 0, rub: 0 }; let tyreSq = 0, tyreRub = 0; // this frame's tyres (tyre-fx.js)
// ruts: torn turf on grass (dark earth), lighter scuffs on gravel and sand
const ruts = new Skids( scene, [ 0.07, 0.055, 0.035 ], 0.13 ), ruts2 = new Skids( scene, [ 0.25, 0.21, 0.16 ], 0.13 );
const liftMarks = skids.lift.bind( skids );
skids.lift = () => { liftMarks(); ruts.lift(); ruts2.lift(); };
const airport = new Airport( world, scene );
const structures = new Structures( world, scene );
const fuel = new Fuel( world, scene ); // fuel station canopies you can drive under
const charge = new Charge( world, scene ); // EV charging stations (src/charge.js; .claude/rules/charging.md)
// dirt on the driven car and the car washes that take it off (src/dirt.js, src/wash.js; .claude/rules/carwash.md)
const dirt = new Dirt( store );
const washRaw = { throttle: 0, steer: 0, handbrake: false, lookX: 0, lookY: 0 }; // the controls as the player holds them (a wash takes the car over)
const wash = new Wash( world, scene, { dirt, camera, warm: r => warmUp( r ), get audio() { return audio; }, t, get vehicle() { return vehicle; }, few: () => S.detail <= 1 ? 0.4 : S.detail === 2 ? 0.55 : 1, onDone: ( w, before, full, res ) => { if ( res ) track( 'coinwash', w.ch, [ 'none', 'bronze', 'silver', 'gold' ][ res.medal ], res.score ); game.washed( w, before, full, res ); } } );
const malls = new Malls( world, scene ); // the big shopping centres, their roof decks, garages and underground car parks
const signs = new Signs( world, scene ); // town signs and distance boards at the city limit
const signals = new Signals( world, scene ); signals.onLand = k => audio.bang( 0.25 + 0.6 * k, 'metal' ); // the real junctions' lights and lane signs
const cityGates = new CityGates( world, scene ); // the black LED gates where the main roads come into Tallinn
const harbour = new Harbour( world, scene ); // quay decks and walls in the harbours
const vanasadam = new Vanasadam( world, scene ); // Admirali sild and the gymkhana on the D-terminal yard
const ulemisteLot = new UlemisteLot( world, scene ); // Ülemiste keskus car park as on the photo: islands, trolley shelters, zebras, speed bumps (src/ulemiste-lot.js)
// Shaders of something about to appear while driving are compiled ahead, off the frame (a new kind of material used to stop
// the picture for 50 to 80 ms a program on Windows, 0.4 s for a car with five new kinds). Compiled for the target the city is
// drawn into (`present`): a program is specific to it.
// A compiled program's first use asks the driver for its uniforms and attributes and waits for the answers, on the frame: a city car coming in brought seven
// at once, 130 ms on a slow machine. Asked here instead, in the idle time, a program a turn, before the mesh is let in (22 Dec 2026).
const askedOf = new WeakSet();
const askPrograms = async () => {

	for ( ; ; ) {

		const p = renderer.info.programs.find( q => ! askedOf.has( q ) && q.isReady() );
		if ( ! p ) return;
		askedOf.add( p );
		await nextIdle();
		if ( renderer.info.programs.includes( p ) ) { p.getUniforms(); p.getAttributes(); }

	}

};
const warmUp = root => { renderer.setRenderTarget( lite ? null : lookRT ); let p; try { p = renderer.compileAsync( root, camera, scene ); } catch { p = Promise.resolve(); } renderer.setRenderTarget( null ); return p.then( r => askPrograms().then( () => r ) ); };
setPrep( o => tagOne( o ) );
if ( isTouch ) setWarmLimit( 1, 1 ); // phones: one shader compile at a time (reveal.js)
setWarm( o => { const v = o.layers.mask; o.layers.mask = o.userData.rv; const p = warmUp( o ); o.layers.mask = v; return p; } );
const cityCars = new CityCars( roads.parked, scene, c => setEnv( c, envTex, 0.9 ), c => warmUp( c.root ) ); // the game's own cars among the parked ones
// every street car's light copy drawn once behind the first loading screen (citycars.js warmSet): small and under the ground before the camera,
// through the frames the screen still covers (frame: carWarmTick), then thrown away; their programs stay
let carWarm = null;
const CAR_WARM_MS = + ( /[?&]carwarm=(\d+)/.exec( location.search ) || [] )[ 1 ] || 7000; // the longest the first loading screen waits for them (?carwarm=: test tools on machines with no graphics card)
function warmCars() {

	if ( carWarm || isTouch || S.detail < 2 ) return Promise.resolve();
	const W = carWarm = { g: null, cars: [], n: 0, dead: false };
	return cityCars.warmSet( CAR_WARM_MS * 0.5 ).then( cars => {

		if ( W.dead ) { for ( const c of cars ) c.dispose(); return; }
		const g = new THREE.Group(); g.name = 'car-warm'; g.scale.setScalar( 0.02 );
		for ( const c of cars ) { c.root.position.set( 0, 0, 0 ); c.root.traverse( o => { o.frustumCulled = false; } ); g.add( c.root ); }
		W.cars = cars;
		return warmUp( g ).then( () => { if ( W.dead ) { for ( const c of cars ) c.dispose(); return; } W.g = g; carWarmTick(); scene.add( g ); } );

	} ).catch( () => {} );

}
const _cwF = new THREE.Vector3();
function carWarmTick() {

	const W = carWarm; if ( ! W || W.dead ) return;
	if ( W.g ) { camera.getWorldDirection( _cwF ); W.g.position.copy( camera.position ).addScaledVector( _cwF, 16 ); W.g.position.y -= 4; }
	// the screen has gone (or was never up): out. Cars that came too late are not drawn at all: their first draw would stop the first seconds of the drive.
	if ( ! spawning && ! city.show && ( ! W.g || ++ W.n > 2 ) ) { W.dead = true; if ( W.g ) scene.remove( W.g ); for ( const c of W.cars ) c.dispose(); }

}
// car repair workshops (src/workshops.js): drive in through the door and a card asks whether to put the parts you have won on
// the car (shopOpen, below the garage's part functions); the answer puts the car back before the door, nose out. Visits are the
// workshop tasks: tuning.js parts with src 'shop' open at their `n` different workshops.
const shopsSeen = new Set( store.get( 'shops', [] ) );
let shopAt = null; // the workshop the car is in
const shopCard = new ShopCard(); // holds the game like the results screen does (paused = true) while it is up
const shopMarks = ( E, N, r ) => WORKSHOPS.map( q => { const p = worldToEN( q.x, q.z ); return { E: p.E, N: p.N, done: shopsSeen.has( q.k ), name: q.n }; } ).filter( p => Math.hypot( p.E - E, p.N - N ) < r );
const workshops = new Workshops( world, scene, { onEnter: w => {

	const first = ! shopsSeen.has( w.k );
	shopsSeen.add( w.k ); store.set( 'shops', [ ...shopsSeen ] );
	track( 'shop', String( w.k ), String( shopsSeen.size ) );
	const was = new Set( TUNE_PARTS.filter( partIsOpen ) ); // open before this visit (and the level its XP may bring)
	if ( first ) xp.add( 100, t( 'Töökoda' ), 'shop' );
	for ( const id of TUNE_PARTS ) { const u = partUnlock( id ); if ( u.src === 'shop' && shopsSeen.size >= u.n && ! partsOwned.has( id ) ) { partsOwned.add( id ); shownParts && shownParts.add( id ); track( 'unlock', 'shoppart', id ); } }
	store.set( 'parts', [ ...partsOwned ] ); if ( shownParts ) store.set( 'partsShown', [ ...shownParts ] );
	shopAt = w; vehicle.vel.set( 0, 0, 0 );
	shopOpen( first, TUNE_PARTS.filter( id => partIsOpen( id ) && ! was.has( id ) ) );

} } );
// car dealers (src/dealers.js): slow down before a house's door; all of a brand's houses open its car
const dealersSeen = new Set( store.get( 'dealers1', [] ) ); setDealers( dealersSeen );
const dealerSub = q => q.brands.map( b => { const [ a, n ] = brandCount( b ); return `${b} ${a}/${n}`; } ).join( ' | ' );
const dealerMarks = ( E, N, r ) => DEALERS.map( q => { const p = worldToEN( q.x, q.z ); return { E: p.E, N: p.N, done: dealersSeen.has( q.k ), name: q.n, sub: dealerSub( q ) }; } ).filter( p => Math.hypot( p.E - E, p.N - N ) < r );
let dealerT = 0;
function dealerTick( dt ) {

	if ( ( dealerT += dt ) < 0.25 ) return; dealerT = 0;
	const q = dealerAt( vehicle.pos.x, vehicle.pos.z, vehicle.vel.length() ), o = q && dealerVisit( q.k );
	if ( ! o ) return;
	store.set( 'dealers1', [ ...dealersSeen ] ); track( 'dealer', q.k, String( o.n ) );
	xp.add( o.xp, t( 'Autoesindus' ), 'dealer' );
	const car = o.cars.map( specOf ).filter( Boolean ).map( c => c.name ).join( ', ' );
	game.pop( car ? t( 'MARK KOOS' ) : o.china ? t( 'HIINA MARGID KOOS' ) : o.all ? t( 'KÕIK ESINDUSED' ) : t( 'UUS ESINDUS' ), 'good', car || o.china || o.all ? 5 : 3.5, `${q.n} | ${dealerSub( q )}${car ? ' | ' + car : ''}` );
	refreshUI(); checkUnlocks();

}
// part crates hidden in town (src/crates.js): drive up to one and its tuning part is the account's, for every car
const crates = new Crates( { scene, owned: partsOwned, onFind: c => {

	store.set( 'parts', [ ...partsOwned ] );
	const name = c.kind === 'wheel' ? WHEEL_DATA[ c.part ].name : tuneName( c.part );
	shownParts && shownParts.add( c.part ); store.set( 'partsShown', [ ...( shownParts || [] ) ] );
	track( 'crate', c.part, String( CRATES.length - crates.left() ) );
	audio.vary( 'metal', 0.9, 0.2 ); xp.add( 250, t( 'Jupikast' ), 'crate' );
	toast( ( c.kind === 'wheel' ? t( 'Jupikast: velg %n on sinu' ) : t( 'Jupikast: aeroketas %n on sinu' ) ).replace( '%n', name ) + ` (${ CRATES.length - crates.left() }/${ CRATES.length })`, 5000 );
	carStale = true; refreshUI();

} } );
// secret cars standing somewhere on the map (src/secret.js): drive up to one and it is yours (the unlock notice offers it)
const secrets = new Secrets( { scene, store, setEnv: c => setEnv( c, envTex, 0.9 ), warm: c => warmUp( c.root ), onOpen: () => { audio.vary( 'bov', 0.7, 0.1 ); audio.vary( 'metal', 0.9, 0.2 ); audio.vary( 'metal', 0.7, 0.2, { delay: 0.7 } ); }, onFind: ( id, s ) => {

	track( 'secret', id );
	sortGarage(); account.found( [], [], [], { secret: secrets.keys() } );
	// the player jumps in: the car they came in is swapped for this one where it stands (no unlock notice: they are in it)
	shownUnlocks.add( id ); store.set( 'unlocksShown', [ ...shownUnlocks ] );
	if ( ! game.run && ! spawning ) { selectCar( id ); vehicle.place( s.x, s.z, s.yaw, s.y + 1 ); toast( specOf( id ).name ); }
	refreshUI(); checkUnlocks();

} } );
setSecretCheck( id => secrets.has( id ) );
initScatter( scene, world ); // loose tyres of knocked tyre walls: one shared mesh
const tabasalu = new Tabasalu( world, scene, c => setEnv( c, envTex, 0.9 ) );
const laitseRing = new LaitseRing( world, scene ), laitseRx = new LaitseRx( world, scene ); // LaitseRallyPark's ring and its twin track (src/laitse.js)
const oismaeKart = new OismaeKart( world, scene ); // the Õismäe kart track, Paldiski mnt 229a (src/oismae-kart.js)
const jaanimae = new Jaanimae( world, scene, c => setEnv( c, envTex, 0.9 ) ); jaanimae.onMask = c => malls.addMask( c ); // Jaanimäe rallirada, Rahula: the 2007 gravel track, its banks and paddock (src/jaanimae.js)
const vasalemma = new Vasalemma( world, scene, c => setEnv( c, envTex, 0.9 ) ); vasalemma.onMask = c => malls.addMask( c ); // Vasalemma's rallycross track round the quarry lakes (src/vasalemma.js)
const speedway = new Speedway( world, scene ); // Hipodroomi Speedway on the trotting track (src/speedway.js)
const KARTS = [ oismaeKart, laitseRing, laitseRx, jaanimae, vasalemma, speedway ]; // every purpose-built track of src/kart-track.js
setPlaceTex( renderer, () => S.detail ); // the places' baked textures: half size on the light levels (src/place-tex.js)
setWallGoneCity( wallGoneCity ); const vabaduse = new Vabaduse( world, scene ); // Vabaduse väljak: the Victory Column, the square, Jaani kirik, the flags on Vabaduse väljak 10
vabaduse.onMask = c => malls.addMask( c ); // the world's ground goes where the terrace, the stairs and the car park's ramp lay their own
const skijump = new SkiJump( world, scene ); // the Nõmme ski jump: tower, inrun, landing hill, the jump challenge (modes.js)
malls.addMask( skijump.maskCells() ); // the world's ground goes where the hill lays its own
const maarjamae = new Maarjamae( world, scene ); // the Maarjamäe memorial's stands and walls from the lidar (Pirita tee)
malls.addMask( maarjamae.maskCells() );
hookJarve( world ); malls.addMask( jarveCells() ); // Järve keskus' car park under the house (src/jarve.js)
hookCruise( world ); // the cruise terminal's roof promenade is a road (src/cruise.js)
const nommeTurg = new NommeTurg( world, scene ); // Nõmme turg: stalls that fly, the fountain; Nõmme sild's deck (src/nomme-turg.js)
const nommeHill = new NommeHill( world, scene ); nommeHill.onMask = c => malls.addMask( c ); nommeHill.rails = ( runs, ground ) => raceway.rails.build( runs, ground, new THREE.MeshLambertMaterial( { vertexColors: true } ), true ); // Nõmme mägi: the footways and the slope beside Ehitajate tee from the lidar (src/nomme-hill.js)
const harjumagi = new Harjumagi( world, scene ); malls.addMask( harjumagi.maskCells() ); // Harjumägi: the Ingeri bastion's ground and faces from the lidar (src/harjumagi.js)
const football = new Football( world, scene ); // football pitches: lines, goals, a ball; A. Le Coq Arena and its car football (src/football.js)
malls.addMask( football.maskCells() );
const keilaJuga = new KeilaJuga( world, scene ); // Keila juga, the waterfall at Keila-Joa (src/keilajuga.js)
const viruGate = new ViruGate( world, scene ); // the Viru gate's two round towers at the head of Viru tänav (src/virugate.js)
const tammRamp = new TammsaareRamp( world, scene ); // the Tammsaare tee footbridge's spiral ramp (src/tammsaare-ramp.js)
const teletorn = new Teletorn( world, scene ); malls.addMask( teletorn.maskCells() ); // the TV tower's entrance ramp, gallery and grass roof (src/teletorn.js)
for ( const id of DROP_WAY_IDS ) DROP_WAYS.add( id ); // the lighthouse yard's drives: pale gravel there, not asphalt
const pakri = new Pakri( world, scene ); pakri.onMask = c => malls.addMask( c ); setWallGone( wallGone ); // Pakri cape: the klint, the lighthouses, the houses, the wind turbines (src/pakri.js)
DROP_DECKS.push( ...DROP_DECK_TESTS ); LOW_RAIL.push( ...LOW_RAIL_TESTS );
const landmarks = new Landmarks( world, scene ); // the landmarks of Martin's list: measured shapes, drawn surfaces and windows (src/landmarks.js)
const laane = new Laane( world, scene ); // Keila church, the An-12 at Keila, the footbridge at Vääna-Jõesuu (src/laane.js)
const garageRamps = new GarageRamps( world, scene ); malls.addMask( garageRamps.maskCells() ); // sunk ramps into underground garages (src/garage-ramps.json)
// What the hand-built places tell the builder and the world about a spot (whose ground, what may stand there, whose paving lies over the map's) is one module of
// rules read from data alone, src/place-rules.js: no scene in it, so the builder can ask it off the main thread too. The places' classes above read the same rules.
world.treeClear = treeClear; Object.assign( roads, ROAD_RULES );
Promise.all( [ import( './vanaka.js' ), import( './offroad.js' ) ] ).then( ( [ a, b ] ) => {

	vanaka = new a.Vanaka( world, scene, roads ); vanaka.onMask = c => malls.addMask( c );
	offroad = new b.Offroad( { vehicle, store, toast } ); offroad.onSplash = () => audio.splash(); offroad.onDone = offDone; offroad.onStart = offStart; offroad.onPut = () => { skids.lift(); keepYaw = null; };
	if ( window.__game ) { window.__game.offroad = offroad; window.__game.vanaka = vanaka; }

} ).catch( e => { offFail = true; console.warn( 'offroad', e ); } );
const raceway = new Raceway( world, scene, c => setEnv( c, envTex, 0.9 ), c => warmUp( c.root ) ); // the street circuits dressed as race tracks
raceway.noRail = noRail;
const shopSigns = new ShopSigns( world, scene ); // name boards over the shops, cafes and banks OSM knows (shopsigns.js)
const ads = new Ads( world, scene ); roads.ads = ads; // outdoor adverts: billboards, LED screens, shelters (ads.js, public/ads)
const stuntpark = new StuntPark( world, scene, { raceway, setEnv: c => setEnv( c, envTex, 0.9 ) } ); // the Harku quarry as a stunt park: jumps, banks, pillars, the paddock (src/stuntpark.js)
// Lil Pilla Palla's concert at Lauluväljak (src/concert.js): the stage, the audience of cars, the album from the stage's own speakers
const concert = new Concert( world, scene, { tier: () => S.detail, height: () => renderer.domElement.height, sound: () => audio.ctx && audio.comp ? { ctx: audio.ctx, out: audio.comp } : null, level: () => audio.muted || ! started || inMenu || bench.on ? 0 : S.music, on: {
	song: ( s, near ) => { if ( near && started && ! inMenu && ! paused ) showNowPlaying( s.f, t( 'Laval praegu' ) ); },
	arrive: () => gigArrive(), heard: () => achEv( 'gig' ), cheer: () => track( 'gig', 'cheer' ) } } );
// the village swing by the sea at the Open Air Museum, Lil Pilla Palla singing "Kiik" on it (src/kiik.js); `gigAt()`: which of the two the car hears
const kiik = new Kiik( world, scene, { tier: () => S.detail, sound: concert.opt.sound, level: concert.opt.level, on: { arrive: s => { track( 'gig', 'swing' ); showNowPlaying( s.f, t( 'Külakiigel praegu' ) ); }, cheer: () => track( 'gig', 'cheer' ) } } );
const gigAt = () => kiik.k > concert.k ? kiik : concert;
const quarryWorks = new QuarryWorks( world, scene, stuntpark, { tier: () => S.detail } ); // machines, the crushing plant, stockpiles and site cabins on the quarry's empty floor (src/quarry-works.js)
airport.vehicle = vehicle;
vanasadam.vehicle = vehicle;
const bussipark = new Bussipark( world, scene ); // TLT's bus depot at Kadaka tee: canopies, buses, the wash hall, Bussipargi vigursõit (src/bussipark.js)
bussipark.vehicle = vehicle;
const trollipark = new Trollipark( world, scene ); trollipark.vehicle = vehicle; // the trolley depot at Paldiski mnt 48: Trollipargi vigursõit (src/trollipark.js)
const zooTrain = new ZooTrain( world, scene ); // the zoo's children's train on its loop: park beside it and ride (src/zootrain.js)
const kristiine = new Kristiine( world, scene ); // Kristiine vigursõit on the centre's covered parking floor and roof deck (src/kristiine.js; the car park itself is a site of malls.js)
kristiine.vehicle = vehicle;
const icePads = ICE_SITES.map( S => new IceTrack( world, scene, S ) ); for ( const p of icePads ) p.vehicle = vehicle; // the slippery tracks at Männiku and Laitse (src/ice.js)
const kopli = new Kopli( world, scene ); // the tip of the Kopli peninsula: the oil terminal's tanks, cranes, the plate hall, the bulk carrier's decks, Kopli vigursõit (src/kopli.js)
kopli.vehicle = vehicle;
hookPlatforms( world ); // Balti jaam's platforms (src/platforms.js)
const groundPaint = new GroundPaint( world, scene ); // Lennusadam's rings, Rannamäe tee's walkers' half (src/ground-paint.js)
const fleet = new Fleet( world, scene ), linda = new Linda( world, scene ), t1show = new T1Show( world, scene ), mural = new Mural( scene, renderer ), railway = new Railway( world, scene, fleet ), stops = new Stops( world, scene ), crossings = new Crossings( world, scene, railway ); let stopWas = - 1; // the main lines and the running trains (src/railway.js); the parked trolleys, Elron's trains, Lux Express coaches (src/fleet.js)
const cargoShips = new CargoShips( world, scene ); // cargo ships at the quays of Kopli, Muuga and Paldiski (src/ships.js)
const marinas = new Marinas( world, scene, () => TIERS[ S.detail ].id < 3 ); // pontoons, moored boats and flags in the small harbours (src/marinas.js)
tabasalu.vehicle = vehicle; for ( const k of KARTS ) k.vehicle = vehicle;
let car = null;

function makeCar( id ) {

	// an XP car's model loads on demand: the stand-in drives until it is in, then the real one takes its place
	if ( ! hasCarModel( id ) ) carModel( id ).then( ok => { if ( ok && car && car.id === id && ! car.real ) makeCar( id ); } );
	if ( car ) { scene.remove( car.root, car.shadow ); car.dispose(); }
	car = buildCar( id, S.colors[ id ] || 0 );
	car.id = id; car.real = hasCarModel( id );
	car.setEmblem( ownEmblem() );
	setEnv( car, envTex, 0.9 );
	car.setRim( RIMS[ S.rims[ id ] || 0 ] );
	fitWheels( car ); fitAero( car ); fitEngine( car ); fitLook( car );
	scene.add( car.root, car.shadow );
	// the car casts no shadow into the kept shadow map (it would stay behind as a ghost): it gets its projected one
	car.root.traverse( o => { if ( o.isMesh ) { o.castShadow = false; o.receiveShadow = true; o.userData.sh = 1; } } );
	carShadow.build( car.root, scene );
	dirt.setCar( id ); dirt.attach( car ); // its own dirt, kept per car
	applyRide(); // the ride height depends on the car's arches

}

const carShadow = new CarShadow( SUN_DIR );
const _up = new THREE.Vector3();
let carStale = false;
function syncCar() { if ( carStale || ( car && car.id !== S.car ) ) { carStale = false; makeCar( S.car ); } }

function selectCar( id, lent = false ) { // lent: the rescue mode's vehicle for one callout, not remembered as the player's car

	if ( ! lent && ! carOpen( id ) ) return; // a locked car is only for looking at (garage)
	gview = null;
	if ( S.car !== id ) track( 'car', id );
	S.car = id;
	if ( ! VR_ASK && ! lent ) store.set( 'car', id );
	if ( ! studLoan ) iceAsked = null; // the lent studs go over to the new car; one without them is asked again
	const spec = driveSpec( id ); // the fitted parts in the car's data (tuning.js)
	vehicle.setSpec( spec );
	vehicle.setAssist( S.aid );
	vehicle.tune = S.tune[ id ] || {};
	engineTune();
	audio.setCar( id );
	// browsing the garage only changes what stands on the turntable; the car in the street is built once, on the way out
	if ( inMenu && onTable() ) carStale = true; else makeCar( id );
	// on the level the car is on (a car park underground, a deck): from the terrain up it was put on the street above
	if ( started && ! spawning ) vehicle.place( vehicle.pos.x, vehicle.pos.z, vehicle.yaw, vehicle.pos.y + 1 );
	refreshUI();

}


// ---------- showroom (main menu) ----------
const show = new THREE.Scene();
let showMirror = null;
const showCam = new THREE.PerspectiveCamera( 30, innerWidth / innerHeight, 0.1, 100 );
show.background = new THREE.Color( 0x141a33 );
show.add( new THREE.HemisphereLight( 0xdfe6f0, 0x15161a, 0.55 ) );
const key = new THREE.SpotLight( 0xffd9a8, 170, 30, 0.55, 0.6 );
key.position.set( 4, 7, 3 ); key.castShadow = true; key.shadow.mapSize.set( 2048, 2048 ); key.shadow.bias = - 0.0002;
show.add( key, key.target );
const rim = new THREE.DirectionalLight( 0xb9d0ff, 1.3 ); rim.position.set( - 5, 3, - 6 ); show.add( rim );
{

	// the floor (11 Dec 2026, Martin: a reflection on the floor, no red ring round the car): a mirror under a glossy dark
	// floor that lets more of it through near the car; the soft light pool and the grid stay
	const c = document.createElement( 'canvas' ); c.width = c.height = 512;
	const x = c.getContext( '2d' );
	const g = x.createRadialGradient( 256, 256, 10, 256, 256, 256 );
	g.addColorStop( 0, 'rgba(46,54,70,0.58)' ); g.addColorStop( 0.3, 'rgba(34,38,58,0.72)' ); g.addColorStop( 0.62, 'rgba(24,28,48,0.88)' ); g.addColorStop( 1, 'rgba(20,26,51,1)' );
	x.fillStyle = g; x.fillRect( 0, 0, 512, 512 );
	x.strokeStyle = 'rgba(255,255,255,0.05)'; x.lineWidth = 2;
	for ( let i = 0; i <= 512; i += 32 ) { x.beginPath(); x.moveTo( i, 0 ); x.lineTo( i, 512 ); x.stroke(); x.beginPath(); x.moveTo( 0, i ); x.lineTo( 512, i ); x.stroke(); }
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace;
	const floor = new THREE.Mesh( new THREE.CircleGeometry( 14, 64 ), new THREE.MeshStandardMaterial( { map: t, roughness: 0.35, metalness: 0.2, transparent: true, depthWrite: false } ) );
	floor.rotation.x = - Math.PI / 2; floor.position.y = 0.002; floor.receiveShadow = true; floor.renderOrder = 1;
	const q = isTouch ? 0.4 : 0.6;
	const mirror = new Reflector( new THREE.CircleGeometry( 14, 64 ), { clipBias: 0.003, textureWidth: Math.round( innerWidth * q ), textureHeight: Math.round( innerHeight * q ), color: 0x7a8494 } );
	mirror.rotation.x = - Math.PI / 2;
	// the mirror's own pass must not see the floor laid over it
	const reflect = mirror.onBeforeRender;
	mirror.onBeforeRender = function ( ...a ) { floor.visible = false; reflect.apply( this, a ); floor.visible = true; };
	show.add( mirror, floor );
	showMirror = mirror;

}

const turntable = new THREE.Group();
show.add( turntable );
let showCar = null;
// The garage keeps every car it has built (phones: the last SHOW_KEEP), and builds the cars of the open group ahead of the
// player (warmGarage: model, materials, textures on the video card, shaders), so a switch only swaps what stands on the
// turntable. It never shows the procedural stand-in: while a model is still loading the car's thumbnail stands in the free
// space (#gthumb) and the turntable is empty.
const showCache = new Map(), SHOW_KEEP = matchMedia( '(pointer:coarse)' ).matches ? 6 : 40;
function buildShow( id ) {

	const c = buildCar( id, S.colors[ id ] || 0 );
	c.id = id; c.real = true;
	c.setEmblem( ownEmblem() );
	setEnv( c, studioEnv, 0.55 );
	c.root.position.y = 0.56;
	c.setRim( RIMS[ S.rims[ id ] || 0 ] );
	fitWheels( c ); fitAero( c ); fitEngine( c ); fitLook( c );
	return c;

}

function makeShowCar() {

	const vid = viewId();
	if ( showCar ) { turntable.remove( showCar.root ); showCar = null; }
	const th = $( 'gthumb' );
	if ( ! hasCarModel( vid ) ) {

		th.src = `./cars/${vid}.webp`; th.classList.add( 'on' );
		carModel( vid ).then( ok => { if ( ok && inMenu && ! showCar && viewId() === vid ) makeShowCar(); } );
		return;

	}

	th.classList.remove( 'on' );
	let c = showCache.get( vid );
	showCache.delete( vid );
	if ( ! c ) c = buildShow( vid );
	else {

		// repainted or re-rimmed while it was put away
		if ( ! carFixed( vid ) ) { const v = S.colors[ vid ] || 0; if ( typeof v === 'string' ) c.setHex( v ); else c.setColor( v ); }
		c.setRim( RIMS[ S.rims[ vid ] || 0 ] );
		fitWheels( c, vid === S.car && gwPeek || undefined ); fitAero( c, vid === S.car ? aeroPeek() : undefined ); fitEngine( c );

	}

	showCache.set( vid, c ); // newest last
	for ( const [ id, old ] of showCache ) { if ( showCache.size <= SHOW_KEEP ) break; showCache.delete( id ); old.dispose(); }
	showCar = c; fitLook( c );
	turntable.add( c.root );

}

// Ahead of the player: the cars of the grid, nearest to the one shown first. One car per idle moment: load the
// model (the XP cars come over the network), build it, send its textures to the video card and compile its shaders.
let warmRun = 0;
const idle = () => new Promise( r => ( window.requestIdleCallback ? requestIdleCallback( r, { timeout: 400 } ) : setTimeout( r, 60 ) ) );
async function warmGarage() {

	const run = ++ warmRun;
	if ( ! inMenu || menuView !== 'garage' ) return;
	const ids = garageCars(), i = Math.max( 0, ids.indexOf( viewId() ) ), order = [];
	for ( let d = 1; d <= ids.length; d ++ ) for ( const id of [ ids[ ( i + d ) % ids.length ], ids[ ( i - d + ids.length * 2 ) % ids.length ] ] ) if ( id !== viewId() && ! order.includes( id ) ) order.push( id );
	for ( const id of order.slice( 0, SHOW_KEEP - 1 ) ) carModel( id ); // every download starts now, side by side
	for ( const id of order.slice( 0, SHOW_KEEP - 1 ) ) {

		if ( showCache.has( id ) ) continue;
		if ( ! await carModel( id ) ) continue;
		await idle();
		if ( run !== warmRun || ! inMenu || menuView !== 'garage' ) return;
		if ( showCache.has( id ) ) continue;
		const c = buildShow( id ), keep = [ ...showCache ];
		showCache.clear(); showCache.set( id, c ); for ( const [ k, v ] of keep ) showCache.set( k, v ); // oldest: the first to go when the cache is full
		c.root.traverse( o => { const m = o.material; if ( m ) for ( const k of [ 'map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap' ] ) if ( m[ k ] && m[ k ].image ) renderer.initTexture( m[ k ] ); } );
		try { if ( renderer.compileAsync ) await compileShow( c.root ); } catch { /* compiled on first use instead */ }

	}

}

// The garage's first opening (Martin, 15 Dec 2026: slow): it lights the cars with its own spot light, rim light and floor
// mirror, so every material of the shown car was a new program, all compiled on the garage's first frame (1.9 .. 2.6 s
// stalls in the analytics). Once the menu stands, the player's car is built for the turntable ahead of time, its textures
// sent to the card and its programs and the floor's compiled in the background, so the first garage frame only draws.
// A program is specific to the target it draws into: the screen or lookRT (`present`), and the floor mirror's own target.
function compileShow( root ) {

	const ps = [];
	for ( const rt of [ lite ? null : lookRT, lite && showMirror.getRenderTarget ? showMirror.getRenderTarget() : undefined ] ) {

		if ( rt === undefined ) continue;
		renderer.setRenderTarget( rt );
		try { ps.push( renderer.compileAsync( root, showCam, show ) ); } catch { /* compiled on first use */ } finally { renderer.setRenderTarget( null ); }

	}

	return Promise.all( ps );

}
let showWarmed = false, showReady = false, showAsk = 0;
// Opened before that was done (23 Dec 2026: the menu is there seconds earlier now), the garage shows the car's picture until it is,
// five seconds at most: the first frame otherwise compiled everything at once and held the menu.
function showroomReady() {

	if ( showReady ) return true;
	const now = performance.now(), th = $( 'gthumb' );
	if ( ! showAsk ) { showAsk = now; warmShowroom(); }
	if ( now - showAsk > 5000 ) { showReady = true; if ( showCar ) th.classList.remove( 'on' ); return true; }
	if ( ! th.classList.contains( 'on' ) ) { th.src = `./cars/${viewId()}.webp`; th.classList.add( 'on' ); }
	return false;

}
async function warmShowroom() {

	if ( showWarmed ) return;
	const id = viewId();
	if ( ! hasCarModel( id ) ) { if ( await carModel( id ) ) setTimeout( warmShowroom, 500 ); return; }
	showWarmed = true;
	try {

		await idle();
		let c = showCache.get( id );
		if ( ! c ) { c = buildShow( id ); showCache.set( id, c ); }
		const tex = new Set();
		c.root.traverse( o => { const m = o.material; if ( m ) for ( const k of [ 'map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap' ] ) if ( m[ k ] && m[ k ].image ) tex.add( m[ k ] ); } );
		for ( const x of tex ) { await idle(); renderer.initTexture( x ); } // one a turn: the menu is in use meanwhile
		if ( ! renderer.compileAsync ) { showReady = true; return; }
		const on = c.root.parent === turntable;
		if ( ! on ) turntable.add( c.root );
		const p = compileShow( show );
		if ( ! on && showCar !== c ) turntable.remove( c.root );
		await p;

	} catch { /* compiled on first use instead */ }
	showReady = true;
	if ( showCar ) $( 'gthumb' ).classList.remove( 'on' );

}

// the part of the screen the menu leaves free: the column right of the panel, or the part above the sheet on a portrait phone
function menuContent() {

	const M = $( 'menu' ).getBoundingClientRect(), W = M.right, H = innerHeight, tb = $( 'topbar' ).offsetHeight; // W: the menu's right edge (a centred 16:9 box on ultrawide)
	const scr = document.querySelector( '#menu .screen.on' ), pan = scr && scr.querySelector( '.panel' );
	if ( menuView === 'home' && scr ) {

		// the hub: right of the buttons and above the tiles (a phone: above the sheet)
		const m = scr.querySelector( '.hub-main' ).getBoundingClientRect(), tl = $( 'hub-tiles' ).getBoundingClientRect(), hb = scr.querySelector( '.hub' ).getBoundingClientRect();
		if ( document.body.classList.contains( 'nrw' ) ) return { x: M.left, y: tb, w: W - M.left, h: Math.max( 120, hb.top - tb ) };
		const bottom = tl.height && tl.top > m.top ? tl.top : H;
		return { x: m.right, y: tb, w: Math.max( 160, W - m.right ), h: Math.max( 160, bottom - tb ) };

	}

	if ( menuView === 'streak' && streak && streak.stage() ) { const r = streak.stage().getBoundingClientRect(); return { x: r.left, y: r.top, w: Math.max( 160, r.width ), h: Math.max( 120, r.height ) }; } // src/streak.js: the page keeps a place for the car
	if ( ! pan || ! pan.offsetWidth ) return { x: M.left, y: tb, w: W - M.left, h: Math.max( 120, H - tb ) };
	// v4 garage: the car stands left of the panel on the right (the prototype)
	if ( menuView === 'garage' && ! document.body.classList.contains( 'nrw' ) ) { const r = pan.getBoundingClientRect(); return { x: M.left, y: tb, w: Math.max( 160, r.left - M.left ), h: Math.max( 160, H - tb - $( 'hintbar' ).offsetHeight ) }; }
	const r = pan.getBoundingClientRect(), gc = menuView === 'garage' ? $( 'gcars' ).getBoundingClientRect() : null, gi = menuView === 'garage' ? $( 'gi' ).getBoundingClientRect() : null;
	if ( r.width >= M.width - 2 ) {

		// phone: below the title (and the car's name in the garage), above the car strip and the sheet
		let top = tb, bottom = r.top;
		if ( gi && gi.height ) top = $( 'ci-name' ).getBoundingClientRect().bottom + 4; // v4: #gi runs down to the sheet; the car stands under its name
		if ( gc && gc.height ) bottom = Math.min( bottom, gc.top - 2 );
		return { x: 0, y: top, w: W, h: Math.max( 120, bottom - top ) };

	}

	// the garage: the car stands between the setup panel and the info panel, above the car grid
	const bottom = gc && gc.height ? gc.top - 6 : H;
	const right = gi && gi.width && gi.left > r.right + 160 ? gi.left : W;
	return { x: r.right, y: tb, w: Math.max( 160, right - r.right ), h: Math.max( 160, bottom - tb ) };

}

// shift the picture so the camera's centre lands in the middle of that free space (eased when the sheet grows or shrinks)
function frameContent( cam, dt ) {

	const c = menuContent(), W = innerWidth, H = innerHeight, u = cam.userData;
	const tx = c.x + c.w / 2, ty = c.y + c.h / 2;
	if ( u.fx === undefined || u.fw !== W || u.fh !== H ) { u.fx = tx; u.fy = ty; u.fw = W; u.fh = H; }
	const k = Math.min( 1, dt * 7 );
	u.fx += ( tx - u.fx ) * k; u.fy += ( ty - u.fy ) * k;
	cam.setViewOffset( W, H, W / 2 - u.fx, H / 2 - u.fy, W, H );
	return c;

}

function unframe( cam ) { if ( cam.view && cam.view.enabled ) { cam.clearViewOffset(); cam.userData.fx = undefined; } }

// The garage shows the ride height the car will have on the street (Martin, 15 Dec 2026: changing the height did nothing to
// the car on the turntable). The wheels stand where the suspension holds them at rest in the game (0.265 up in the body
// frame, car.js lowRoom), a lower setting pulls them that much further up into the arches (never past lowRoom, so the tyres
// do not come through the wings) and the whole car comes down with them, the tyres staying on the floor.
function showRide( c, d ) {

	if ( ! c.wheels || ! c.wheels.length ) return;
	const dd = Math.min( d, c.real ? c.lowRoom : d );
	let lift = 0;
	c.wheels.forEach( ( w, i ) => {

		const y = Math.min( c.wheelTop ? c.wheelTop[ i ] : Infinity, 0.265 + ( c.sit || 0 ) + dd );
		w.pivot.position.y = y; lift += y - w.baseY;

	} );
	c.root.position.y = 0.56 - lift / c.wheels.length;
	if ( c.moto ) { c.wheels.forEach( w => { w.pivot.position.y = w.baseY; } ); c.root.position.y = 0.56; c.moto.pose( 0, {} ); } // (on the stand as it was drawn)

}

// a motorcycle's cameras on the bike: the rider's eyes, and over the front mudguard
const cam0 = hd => vehicle.spec.moto ? hd ? new THREE.Vector3( 0, 0.8, - 0.2 ) : new THREE.Vector3( 0, 0.3, 0.75 ) : null;
const MOTO_SOFT = s => s === 1 || s === 2 || s === 4 ? 0 : 1; // off the street he stands on the pegs
const motoV = new THREE.Vector3();
function motoPose( dt ) {

	const v = vehicle, m = v.moto || {}, sp = Math.abs( v.speed ), c = CAMS[ S.cam ] || {};
	if ( ! m.fall ) motoV.lerp( v.vel, 0.3 );
	car.root.updateMatrixWorld();
	car.moto.pose( dt, { steer: v.steer, thr: ctl.throttle, brk: m.walk ? 0 : Math.max( ctl.brake, ctl.handbrake ? 0.6 : 0 ), walk: m.walk || 0, step: m.step || 0, soft: MOTO_SOFT( v.wheels[ 2 ].surf ) * Math.min( 1, sp / 4 ), air: m.air || 0, wl: m.wl || 0, wt: m.wt || 0, fall: m.fall || 0, vel: v.vel, vel0: motoV, ground: ( x, z, y ) => world.ground( x, z, y ) } );
	if ( car.moto.rider ) { const eyes = ( c.hood || c.cockpit ) && ! inMenu && ! game.cine && ! m.fall && ! ( drone.on && drone.view ); if ( car.moto.eyes !== eyes ) { car.moto.eyes = eyes; for ( const h of car.moto.rider.head ) h.visible = ! eyes && h.userData.part !== 'hans'; } }

}

function renderShowroom( dt ) {

		showIdle += dt;
	// the ride height is seen at once: the shell settles onto the wheels
	showDropNow += ( showDrop - showDropNow ) * Math.min( 1, dt * 6 );
	if ( showCar ) showRide( showCar, showDropNow );
	if ( window.__game && window.__game.turn !== undefined ) turntable.rotation.y = window.__game.turn;
	else { if ( showIdle > 3 ) showTurn += dt * 0.25; turntable.rotation.y += ( showTurn - turntable.rotation.y ) * Math.min( 1, dt * 12 ); }
	if ( showIdle > 3 ) showPitch *= 1 - Math.min( 1, dt * 1.5 );
	// the car sits in the middle of the space the menu leaves free, backed off until it fits there
	const c = frameContent( showCam, dt ), H = innerHeight;
	const fov = c.w < c.h * 1.15 ? 40 : 30;
	if ( showCam.fov !== fov ) { showCam.fov = fov; showCam.updateProjectionMatrix(); }
	const tn = Math.tan( fov * Math.PI / 360 ), d = Math.max( 8.6, 2.8 / ( tn * c.w / H ), 1.5 / ( tn * c.h / H ) ), big = Math.max( 1, ( ( specOf( viewId() ) || {} ).tall ? CAR_INFO[ viewId() ].size[ 0 ] : 0 ) / 4700 ), k = d / 8.6 * big; // (the fire engine is 8 m long)
	showCam.position.set( 0, ( 1.55 + showPitch * 8 ) * k, ( 8.6 - showPitch * 3 ) * k );
	showCam.lookAt( 0, 0.55 * big ** 2, 0 );
	present( show, showCam );

}

// ---------- state ----------
let spawning = null; // { at: Vector3, t }
let started = false, paused = false, inMenu = true;
// the benchmark (src/bench.js; the glue is "benchmark" further down): declared here because the pause and menu code above
// the loop ask `bench.on`
let benchRes = null, benchKeep = null;
const benchTmp = { e: new THREE.Euler() };
const bench = new Bench( { t, onDone: R => benchDone( R ) } );
bench.probe = new Probe( renderer, scene ); // the run second by second and what each hitch was (bench-probe.js)
const CAMS = [
	{ name: 'Taga', back: 8.5, up: 2.7, look: 4 },
	{ name: 'Kaugel', back: 14, up: 5, look: 3 },
	{ name: 'Kapott', hood: true },
	{ name: 'Stange', bumper: true },
	{ name: 'Droon', back: 28, up: 22, look: 0 },
	// a closer chase view (11 Dec 2026, a player): lower and nearer, tighter on the car
	{ name: 'Lähedal', back: 5.9, up: 1.85, look: 5, near: true },
	// the driver's seat (11 Dec 2026, Martin): at his eyes, the wheel turning, his hands on it (cockpit.js); not on phones
	{ name: 'Salong', cockpit: true },
	// nearer still (13 Dec 2026, Martin: Lähedal was still too far and backed off at speed): right behind the car, and it
	// holds its distance, so speed and acceleration do not pull it back and the view widens only a little (`fixed`)
	{ name: 'Eriti lähedal', back: 4.5, up: 1.55, look: 5, near: true, fixed: true },
];
// the camera button walks far to near, then the views on the car (indices into CAMS: the stored index stays valid)
const CAM_ORDER = isTouch ? [ 4, 1, 0, 5, 7, 2, 3 ] : [ 4, 1, 0, 5, 7, 2, 6, 3 ];
if ( ! CAMS[ S.cam ] || ! CAM_ORDER.includes( S.cam ) ) S.cam = CAMS[ S.cam ] && CAMS[ S.cam ].cockpit ? 2 : 0;

// ---------- options (shared by the main menu and the pause menu) ----------
driftTune( store.get( 'dtune', null ) );
function dtOpt( key, label, min, max, step, k, unit ) {

	return { label, values: [], tune: { min, max, step, text: v => Math.round( v * k ) + unit + ( Math.abs( v - DRIFT0[ key ] ) < 1e-6 ? '' : ' *' ) }, get: () => DTUNE[ key ],
		set: v => { driftTune( { [ key ]: Math.round( Math.max( min, Math.min( max, v ) ) / step ) * step } ); store.set( 'dtune', { ...DTUNE } ); } };

}

var liveRef = null; // the live city (src/live.js), made after the game
const OPTS = {
	model: { label: 'Sõidumudel', values: [ 'arcade', 'drive' ], names: [ 'Arkaad', 'Simulatsioon' ], get: () => S.model, set: v => { S.model = v; store.set( 'model', v ); vehicle.model = v; track( 'set', 'model', v ); prefsChanged(); } },
	aid: { label: 'Juhiabid', values: [ 'easy', 'medium', 'pro', 'custom' ], cycle: [ 'easy', 'medium', 'pro' ], names: [ 'Algaja', 'Keskmine', 'Pro', 'Kohandatud' ], get: () => presetOf( S.aid ), set: v => setAid( ASSIST_PRESETS[ v ] ) },
	// drift tuning by hand (18 Dec 2026, see DRIFT0 in drive.js): sliders, kept on this device (store `dtune`)
	dthold: dtOpt( 'hold', 'Sirgeks tõmbamine', 0, 1.5, 0.05, 100, '%' ),
	dtgas: dtOpt( 'gas', 'Sirgeks tõmbamine gaasi all (klahvid)', 0, 1, 0.05, 100, '%' ),
	dtspin: dtOpt( 'spin', 'Rattad käivad libisemises ringi (klahvid)', 0, 1, 0.05, 100, '%' ),
	dtcap: dtOpt( 'cap', 'Suurim külglibisemise nurk', 0.5, 1.6, 0.05, 180 / Math.PI, '°' ),
	dtcarry: dtOpt( 'carry', 'Trajektoor pöördub nina suunas', 0, 2, 0.05, 100, '%' ),
	dtpush: dtOpt( 'push', 'Tõuge nina suunas gaasiga', 0, 2, 0.05, 100, '%' ),
	abs: { label: 'ABS', values: [ true, false ], names: [ 'Sees', 'Väljas' ], get: () => S.aid.abs, set: v => setAid( { abs: v } ) },
	tc: { label: 'Veojõukontroll', values: [ true, false ], names: [ 'Sees', 'Väljas' ], get: () => S.aid.tc, set: v => setAid( { tc: v } ) },
	esc: { label: 'Stabiilsuskontroll', values: [ 2, 1, 0 ], names: [ 'Täis', 'Sport', 'Väljas' ], get: () => S.aid.esc, set: v => setAid( { esc: v } ) },
	steer: { label: 'Roolimisabi', values: [ 2, 1, 0 ], names: [ 'Täis', 'Osaline', 'Väljas' ], get: () => S.aid.steer, set: v => setAid( { steer: v } ) },
	brake: { label: 'Pidurdusabi', values: [ true, false ], names: [ 'Sees', 'Väljas' ], get: () => S.aid.brake, set: v => setAid( { brake: v } ) },
	box: { label: 'Käigukast', values: [ 'auto', 'semi', 'manual' ], names: [ 'Automaat', 'Poolautomaat', 'Manuaal' ], get: () => S.aid.box, set: v => setAid( { box: v } ) },
	car: { label: 'Auto', get values() { return CAR_SPECS.filter( c => carOpen( c.id ) ).map( c => c.id ); }, get names() { return CAR_SPECS.filter( c => carOpen( c.id ) ).map( c => c.name ); }, get: () => S.car, set: v => selectCar( v ) },
	color: { label: 'Värv', values: [ 0, 1, 2, 3, 4, 'x' ], names: [ 'Tehase', 'Värv 2', 'Värv 3', 'Värv 4', 'Värv 5', 'Oma' ], get: () => typeof S.colors[ S.car ] === 'string' ? 'x' : S.colors[ S.car ] || 0, set: v => { setPaint( v === 'x' ? $( 'g-color' ).value : v ); } },
	rim: { label: 'Velje värv', values: [ 0, 1, 2, 3, 4, 5 ], names: [ 'Tehase', 'Mustad', 'Kuldsed', 'Valged', 'Punased', 'Sinised' ], get: () => S.rims[ S.car ] || 0, set: v => { S.rims[ S.car ] = v; store.set( 'rims', S.rims ); applyRims(); } },
	// stance (19 Dec 2026): rim size and tyre width only on a tuning shop rim, track and camber on any wheel
	wsize: stOpt( 0, 'Velje suurus', 4, z => z.rimNames ),
	wwidth: stOpt( 1, 'Rehvi laius', 3, z => z.tyreNames ),
	woff: stOpt( 2, 'Rööbe', [ 'Tehase', '+12 mm', '+24 mm', '+36 mm' ] ),
	wcam: stOpt( 3, 'Kalle', [ '0°', '2°', '4°', '6°' ] ),
	height: { label: 'Kõrgus', values: [ 0, 1, 2 ], names: [ 'Tehase', 'Madal', 'Väga madal' ], get: () => S.height, set: v => { S.height = v; store.set( 'height', v ); applyTune(); } },
	place: { label: 'Koht', values: [ - 1, ...PLACES.map( ( _, i ) => i ) ], names: [ placeName( - 1 ), ...PLACES.map( p => p.name ) ], get: () => S.place, set: v => { S.place = v; if ( ! started ) return; if ( inMenu ) { game.stop(); goPlace( v ); } else pendingPlace = v; } },
	cam: { label: 'Kaamera', values: CAM_ORDER, names: CAM_ORDER.map( i => CAMS[ i ].name ), get: () => S.cam, set: v => { S.cam = v; store.set( 'camv', v ); } },
	cfov: { label: 'Salongi vaateväli', values: [ 52, 57, 62, 67, 72, 78 ], names: [ '52°', '57°', '62°', '67°', '72°', '78°' ], get: () => S.cfov, set: v => { S.cfov = v; store.set( 'cfov', v ); } },
	tilt: { label: 'Kaamera kallutus', values: [ 1, 0 ], names: [ 'Kurvi sisse', 'Väljas' ], get: () => S.tilt, set: v => { S.tilt = v; store.set( 'tilt', v ); } },
	susp: { label: 'Vedrustus', values: [ 0, 1, 2 ], names: SUSP.map( x => x.name ), get: () => S.susp, set: v => { S.susp = v; store.set( 'susp', v ); } },
	rush: { label: 'Kiiruseefektid', values: [ 0, 1, 2 ], names: [ 'Väljas', 'Kerge', 'Tugev' ], get: () => S.rush, set: v => { S.rush = v; store.set( 'rush', v ); } },
	dof: { label: 'Kauguse hägu (Ultra, droon)', values: [ 0, 1, 2 ], names: [ 'Väljas', 'Kerge', 'Tugev' ], get: () => S.dof, set: v => { S.dof = v; store.set( 'dof', v ); } },
	tacho: { label: 'Tahhomeeter', values: [ 0, 1 ], names: [ 'Analoog', 'Digiriba' ], get: () => S.tacho, set: v => { S.tacho = v; store.set( 'tacho', v ); applyTacho(); } },
	lang: { label: 'Keel', values: [ 'et', 'en' ], names: [ 'Eesti', 'English' ], get: () => getLang(), set: v => { setLang( v ); applyLang(); } },
	fps: { label: 'Kaadrilimiit', values: [ 'auto', 0, 120, 60 ], get names() { return [ t( 'Auto' ) + ' | ' + Math.round( pacer.fps ), 'Piiramata', '120', '60' ]; }, get: () => S.fps, set: v => { S.fps = v; store.set( 'fps', v ); pacer.setLimit( v ); } },
	// Auto: the governor (quality.js) moves the tier to hold 60 FPS; the row shows the tier in use ("Auto | Madal")
	detail: { label: 'Graafika', values: isTouch ? [ 'auto', 0, 1, 2, 3, 4 ] : [ 'auto', 0, 1, 2, 3, 4, 5 ], get names() { return [ t( 'Auto' ) + ' | ' + t( TIER_NAMES[ S.detail ] ), ...TIER_NAMES ]; }, get: () => S.gfx, set: v => { S.gfx = v; store.set( 'gfx', v ); governor.cap = 0; governor.trial = null; if ( v !== 'auto' ) setTier( v, 'hand' ); else { const k = store.get( 'gfxtier', null ); setTier( TIERS[ k ] ? k : guessTier( GPU, isTouch ), 'hand' ); governor.settle( 2 ); } } },
	engsnd: { label: 'Mootorihääl', values: [ 'synth', 'rec' ], names: [ 'Mootorimudel', 'Salvestis' ], get: () => S.engsnd, set: v => { S.engsnd = v; store.set( 'engsnd3', v ); audio.setCar( S.car ); } },
	turbo: { label: 'Turbohääl', values: [ 0, 1, 2 ], names: [ 'Vaikne', 'Tavaline', 'Valju' ], get: () => S.turbo, set: v => { S.turbo = v; store.set( 'turbosnd', v ); } },
	sfx: { label: 'Mänguheli', values: [ 0, 0.25, 0.5, 0.75, 1 ], names: [ 'Väljas', '25%', '50%', '75%', '100%' ], get: () => S.sfx, set: v => { S.sfx = v; store.set( 'sfx', v ); audio.unlock(); audio.sfxLevel(); } },
	live: { label: 'Teised sõitjad linnas', values: [ 1, 0 ], names: [ 'Näha', 'Peidus' ], get: () => store.get( 'live', 1 ) !== 0 ? 1 : 0, set: v => { store.set( 'live', v ); if ( liveRef ) liveRef.setOn( !! v ); liveCount(); } },
	music: { label: 'Muusika', values: [ 0, 0.25, 0.5, 0.75, 1 ], names: [ 'Väljas', '25%', '50%', '75%', '100%' ], get: () => S.music, set: v => { S.music = v; store.set( 'music', v ); audio.unlock(); audio.musicLevel(); } },
};
// analytics: every settings change by hand (the aids, car and colour report themselves)
for ( const k of [ 'rim', 'wsize', 'wwidth', 'woff', 'wcam', 'height', 'place', 'cam', 'cfov', 'tilt', 'susp', 'rush', 'dof', 'tacho', 'fps', 'detail', 'sfx', 'music', 'engsnd', 'turbo' ] ) {

	const o = OPTS[ k ], set = o.set;
	o.set = v => { set( v ); track( 'set', k, k === 'place' ? PLACES[ v ] && PLACES[ v ].name !== 'Kodu' ? PLACES[ v ].name : 'other' : v ); };

}
let pendingPlace = null;
// the aid preset and every single aid: a change applies at once, the preset row shows "Kohandatud" when it no longer matches
function setAid( a ) {

	S.aid = { ...S.aid, ...a };
	store.set( 'aid', S.aid );
	prefsChanged();
	track( 'set', 'aid', presetOf( S.aid ) );
	const ks = Object.keys( a ); if ( ks.length === 1 ) track( 'set', 'aid.' + ks[ 0 ], a[ ks[ 0 ] ] ); // one aid switched by hand
	vehicle.setAssist( S.aid );
	refreshUI();

}

// The car's physics (the driving model on a Jolt body, jolt-vehicle.js + drive.js) needs Jolt's WASM: it is fetched as
// the page starts and the first drive waits for it (trySpawn). Until `vehicle.sim` is set the car stands still.
function startPhysics( tries = 3 ) {

	return loadJolt().then( () => { vehicle.sim = new JoltSim( vehicle ); } ).catch( e => {

		console.error( e );
		if ( tries > 1 ) return new Promise( r => setTimeout( r, 1500 ) ).then( () => startPhysics( tries - 1 ) );
		track( 'error', 'physics', String( e && e.message || e ).slice( 0, 80 ) );
		toast( t( 'Sõidufüüsikat ei saanud laadida. Laadi leht uuesti.' ) );

	} );

}
startPhysics();

let paintAt = - 1e6;
function setPaint( v ) {

	if ( S.colors[ S.car ] !== v && performance.now() - paintAt > 1500 ) { paintAt = performance.now(); ach.add( 'paint' ); } // (a drag on the colour picker is one change)
	S.colors[ S.car ] = v; store.set( 'colors', S.colors );
	track( 'paint', S.car, typeof v === 'string' ? 'own' : v );
	for ( const c of [ car, showCar ] ) if ( c && c.id === S.car ) { if ( typeof v === 'string' ) c.setHex( v ); else c.setColor( v ); fitLook( c ); }

}

const RIMS = [ null, 0x141416, 0xc9a13b, 0xf0f0ee, 0xb81d24, 0x2456c8 ];
function applyRims() { for ( const c of [ car, showCar ] ) if ( c && ( c !== car || c.id === S.car ) ) c.setRim( RIMS[ S.rims[ c.id || S.car ] || 0 ] ); }

// The tuning shop wheel a car wears (and its stance), put on when the car is built. The wheel file comes on demand: the
// street car is then built again with it (as when an XP car's model arrives), a garage car takes it where it stands.
function fitWheels( c, wid = wheelOf( c.id ) ) {

	if ( ! c.setWheels || c.setWheels( wid, stanceOf( c.id ) ) ) { fitEngine( c ); if ( c.aeroSet && c.aeroSet.some( k => aeroSlot( k ) === 'discs' ) ) fitAero( c, c === showCar && c.id === S.car ? aeroPeek() : undefined ); return; } // the discs sit on the wheel that is on
	wheelPack( wid ).then( ok => {

		if ( ! ok ) return;
		if ( c === car ) makeCar( c.id );
		else if ( showCache.get( c.id ) === c ) { c.setWheels( c === showCar && c.id === S.car && gwPeek || wheelOf( c.id ), stanceOf( c.id ) ); fitAero( c, c === showCar && c.id === S.car ? aeroPeek() : undefined ); fitEngine( c ); refreshUI(); }

	} );

}
// a tuning tile's last line (20 Dec 2026, Martin: a locked part must say clearly where it comes from): open = 'Sinu oma',
// locked = its source with the source's own icon (CSS em[data-src]); a crate part, a circuit, a workshop, the Live city, a level
function srcTag( b, u, open ) {

	const e = b.querySelector( 'em' );
	if ( ! u ) { e.textContent = ''; delete e.dataset.src; b.classList.remove( 'prog' ); return; }
	e.dataset.src = open ? 'own' : u.src;
	// how far along it is (Martin, 23 Dec 2026): so many of the workshops, or the level, with a bar under it
	const a = u.src === 'shop' ? shopsSeen.size : u.src === 'xp' ? xp.level : u.src === 'streak' ? giftHi() : 0, n = u.src === 'shop' ? u.n : u.src === 'xp' ? u.lv : u.src === 'streak' ? u.d : 0, go = ! open && n > 0;
	e.textContent = open ? t( 'Sinu oma' ) : u.src === 'xp' ? `${ t( 'Level' ) } ${ a } / ${ n }` : u.src === 'streak' ? `${ t( 'Päev' ) } ${ a } / ${ n }` : go ? t( '%n töökoda' ).replace( '%n', `${ Math.min( a, n ) } / ${ n }` ) : t( SRC_NAME[ u.src ] );
	b.classList.toggle( 'prog', go ); if ( go ) b.style.setProperty( '--pg', ( Math.min( 1, a / n ) * 100 ).toFixed( 1 ) + '%' );
	b.title = open ? '' : lockText( u );

}
// why a part is locked, in one line: its level, a crate to find, or a way that comes with a later tuning stage
const lockText = u => u.src === 'xp' ? t( 'Lukus: avaneb levelil %l. Sul on level %n.' ).replace( '%l', u.lv ).replace( '%n', xp.level )
	: u.src === 'shop' && u.n ? t( 'Lukus: sõida sisse %a töökotta (kaardil pruunikad märgid). Käidud %k/%a.' ).replace( /%a/g, u.n ).replace( '%k', shopsSeen.size )
	: u.src === 'streak' ? t( 'Lukus: 30 päeva seeria %d. päeva kingitus. Käi iga päev mängus.' ).replace( '%d', u.d )
	: u.src === 'crate' ? t( 'Lukus: peidus jupikastis kuskil Tallinnas. Kast ilmub minikaardile, kui oled sellest 250 m kaugusel.' )
		: t( 'Lukus: %s. Tuleb mängu järgmise tuuninguuuendusega.' ).replace( '%s', t( SRC_NAME[ u.src ] ) );
// the aero parts (car.js setAero): built from the car's own shell, no file to wait for
const aeroWith = ( set, id ) => { const a = { ...set }; for ( const k in a ) if ( ! AERO_UNLOCKS[ k ] || aeroSlot( k ) === aeroSlot( id ) ) delete a[ k ]; a[ id ] = 1; return a; }; // one part a slot
const aeroPeek = () => gaPeek ? aeroWith( aeroOf( S.car ), gaPeek ) : aeroOf( S.car );
function fitAero( c, set = aeroOf( c.id ) ) { if ( c.setAero ) c.setAero( set ); }
// the engine parts that show on the car (car.js setEngine): the tailpipe and the brakes (behind the wheel that is on)
function fitEngine( c ) {

	if ( ! c.setEngine ) return;
	const e = engineOf( c.id ), sp = specOf( c.id );
	if ( gePeek && c === showCar && c.id === S.car ) e[ partKind( gePeek ) ] = partStage( gePeek );
	c.setEngine( { exhaust: sp && sp.ev ? 0 : e.exhaust || 0, brakes: e.brakes || 0 } );

}
// a part's name for the car in question: 'Turbo Sport', 'Kompressor Race'
function partName( p, id = S.car ) { return t( engineName( ENGINE.find( k => k.kind === partKind( p ) ), specOf( id ) ) ) + ' ' + STAGES[ partStage( p ) - 1 ]; }
// one stage of a kind at a time; a click on the one that is on takes it off; a locked one is only looked at
function pickEngine( p ) {

	const k = partKind( p ), n = partStage( p );
	if ( ! engineIsOpen( p ) ) { gePeek = gePeek === p ? null : p; track( 'set', 'enginepeek', p ); }
	else {

		gePeek = null;
		const e = { ...( S.engine[ S.car ] || {} ) };
		if ( e[ k ] === n ) delete e[ k ]; else e[ k ] = n;
		S.engine[ S.car ] = e; store.set( 'engine', S.engine ); track( 'set', 'engine', p + ( e[ k ] ? ':on' : ':off' ) ); respec(); engineTune();

	}
	if ( showCar && showCar.id === S.car ) fitEngine( showCar );
	carStale = true;
	refreshUI();

}
// a paint, a wrap or a sticker (i: 0, 1, 2): a click on the one that is on takes it off, a locked one is only looked at
function pickLook( i, id ) {

	if ( ! lookIsOpen( i, id ) ) { glPeek = glPeek && glPeek[ 1 ] === id ? null : [ i, id ]; track( 'set', 'lookpeek', id ); }
	else {

		glPeek = null; const on = lookOf( lookNow( S.car ) )[ i ] === id;
		S.look[ S.car ] = lookWith( S.car, i, on ? '' : id ); store.set( 'look', S.look ); track( 'set', 'look', id + ( on ? ':off' : ':on' ) );

	}
	if ( showCar && showCar.id === S.car ) fitLook( showCar );
	carStale = true;
	refreshUI();

}
function pickAero( id ) {

	if ( ! aeroIsOpen( id ) ) { gaPeek = gaPeek === id ? null : id; track( 'set', 'aeropeek', id ); }
	else { gaPeek = null; let a = { ...( S.aero[ S.car ] || {} ) }; if ( a[ id ] ) delete a[ id ]; else a = aeroWith( a, id ); S.aero[ S.car ] = a; store.set( 'aero', S.aero ); track( 'set', 'aero', id + ( a[ id ] ? ':on' : ':off' ) ); respec(); }
	if ( showCar && showCar.id === S.car ) fitAero( showCar, aeroPeek() );
	carStale = true;
	refreshUI();

}
// a change in the garage: the turntable car at once, the street car is built again on the way out (carStale)
function applyWheels() { if ( showCar && showCar.id === S.car ) fitWheels( showCar, gwPeek || undefined ); carStale = true; }
function pickWheel( id ) {

	studLoan = false;
	if ( id && ! wheelIsOpen( id ) ) { gwPeek = id; track( 'set', 'wheelpeek', id ); }
	else { gwPeek = null; if ( id ) S.wheels[ S.car ] = id; else delete S.wheels[ S.car ]; store.set( 'wheels', S.wheels ); track( 'set', 'wheel', id || 'own' ); }
	respec(); // (studs)
	applyWheels();
	refreshUI();

}

// ---------- the workshop's card (src/shopcard.js; Martin, 20 Dec 2026: no jump into the menu) ----------
// every tuning part by id, whatever its kind: how it opens, whether it is on the car, its name and picture
const TUNE_PARTS = [ ...WHEEL_ORDER, ...AERO.map( a => a.id ), ...ENGINE_IDS ];
const partSlot = id => WHEEL_UNLOCKS[ id ] ? 'wheel' : AERO_UNLOCKS[ id ] ? aeroSlot( id ) : partKind( id );
const partUnlock = id => WHEEL_UNLOCKS[ id ] || AERO_UNLOCKS[ id ] || ENGINE_UNLOCKS[ id ];
const partIsOpen = id => wheelOpen( id, xp.level, partsOwned, TUNE_ALL, { [ id ]: partUnlock( id ) } );
const partFits = ( car, id ) => WHEEL_UNLOCKS[ id ] ? carTunable( car ) : AERO_UNLOCKS[ id ] ? aeroFits( car, id ) : carEngine( car );
// what a car has in a part's place: a wheel's id, the aero part in that slot, an engine part's stage
const partFitted = ( car, id ) => WHEEL_UNLOCKS[ id ] ? wheelOf( car ) : AERO_UNLOCKS[ id ] ? Object.keys( aeroOf( car ) ).find( k => aeroSlot( k ) === aeroSlot( id ) ) : engineOf( car )[ partKind( id ) ];
const aeroName = id => { const a = AERO.find( q => q.id === id ); return ( a.brand ? a.brand + ' ' : '' ) + t( a.name ); };
const tuneName = id => WHEEL_UNLOCKS[ id ] ? `${ t( 'Velg' ) } ${ WHEEL_DATA[ id ].name }` : AERO_UNLOCKS[ id ] ? aeroName( id ) : partName( id );
function tuneIcon( id ) {

	if ( AERO_UNLOCKS[ id ] ) return `<i class="pw aero" style="background-position:${ aeroPic( id ) }% 0"></i>`;
	if ( WHEEL_UNLOCKS[ id ] ) return `<i class="pw wheel" style="background-position:${ WHEEL_IDS.indexOf( id ) / ( WHEEL_IDS.length - 1 ) * 100 }% 0"></i>`;
	const k = partKind( id ), row = ENG_ROW[ k + '-' + engineSort( specOf( S.car ) ) ] ?? ENG_ROW[ k ];
	return `<i class="pw engine" style="background-position:${ ( partStage( id ) - 1 ) * 50 }% ${ row / 8 * 100 }%"></i>`;

}
// The parts to ask about on this car: won, fitting, not on it and not asked about here before (store `shopAsked`, per car: a
// "not now" is not asked again, the part stays in the garage). One per place on the car: the highest stage of an engine part,
// the newest wheel or disc. A wheel or disc the player chose before the first visit is left alone, only a new one is offered.
function shopOffers( fresh ) {

	const car = S.car, all = store.get( 'shopAsked', {} ) || {}, first = ! all[ car ], asked = new Set( all[ car ] || [] );
	const order = [ ...( shownParts || [] ) ], best = {};
	for ( const id of TUNE_PARTS ) {

		if ( ! partIsOpen( id ) || ! partFits( car, id ) || asked.has( id ) ) continue;
		const on = partFitted( car, id ), slot = partSlot( id ), look = slot === 'wheel' || slot === 'discs';
		asked.add( id );
		if ( look ? on === id || first && on && ! fresh.includes( id ) : ENGINE_UNLOCKS[ id ] ? on >= partStage( id ) : on ) continue;
		if ( ! best[ slot ] || ! look || order.indexOf( id ) > order.indexOf( best[ slot ] ) ) best[ slot ] = id; // (stages come in order: the last is the highest)

	}
	// the twelve cars seen last are kept: every car with every part would pass the account save's 12 000 characters a key
	delete all[ car ]; all[ car ] = [ ...asked ]; for ( const k of Object.keys( all ).slice( 0, - 12 ) ) delete all[ k ];
	store.set( 'shopAsked', all );
	return Object.values( best );

}
// the index the car would have with these parts on: each takes the place of what is there now
const piWith = ids => tunedPi( S.car ) + ids.reduce( ( a, id ) => { const on = partFitted( S.car, id ), old = ! on || WHEEL_UNLOCKS[ id ] ? null : AERO_UNLOCKS[ id ] ? on : partKind( id ) + on; return a + partPi( S.car, id ) - ( old ? partPi( S.car, old ) : 0 ); }, 0 );
function shopOpen( first, fresh ) {

	const parts = shopOffers( fresh ), n = shopsSeen.size, open = TUNE_PARTS.filter( partIsOpen );
	// the next parts: three by workshops, one by level (circuits and the Live city cannot give theirs yet)
	const rows = TUNE_PARTS.filter( id => partUnlock( id ).src === 'shop' && ! partIsOpen( id ) ).sort( ( a, b ) => partUnlock( a ).n - partUnlock( b ).n ).slice( 0, parts.length ? 2 : 3 )
		.map( id => { const u = partUnlock( id ), k = u.n - n; return { icon: tuneIcon( id ), name: tuneName( id ), sub: t( k === 1 ? 'veel 1 uus töökoda' : 'veel %n uut töökoda' ).replace( '%n', k ), a: n, b: u.n }; } );
	const lv = TUNE_PARTS.filter( id => partUnlock( id ).src === 'xp' && ! partIsOpen( id ) ).sort( ( a, b ) => partUnlock( a ).lv - partUnlock( b ).lv )[ 0 ];
	if ( lv ) rows.push( { icon: tuneIcon( lv ), name: tuneName( lv ), sub: t( 'levelil %n, sul on %k' ).replace( '%n', partUnlock( lv ).lv ).replace( '%k', xp.level ), a: xp.level, b: partUnlock( lv ).lv } );
	// a part that opened just now but has no place on this car is still told
	const other = fresh.filter( id => ! partFits( S.car, id ) ).map( tuneName );
	const note = [ other.length ? t( 'Sinu oma, aga sellele autole ei sobi: %n.' ).replace( '%n', other.join( ', ' ) ) : '',
		first ? t( 'Uus töökoda: +100 XP.' ) : parts.length ? '' : t( 'Siin oled juba käinud. Uue jupi saad, kui sõidad uude töökotta.' ) ].filter( Boolean ).join( ' ' );
	paused = true; keys.clear(); rumbleStop(); nitroOff();
	if ( document.pointerLockElement ) document.exitPointerLock();
	shopCard.show( {
		label: t( fresh.some( id => parts.includes( id ) ) ? 'Uus jupp avatud' : 'Autoremont' ), title: t( parts.length > 1 ? 'Paigaldame jupid?' : parts.length ? 'Paigaldame jupi?' : rows.length ? 'Uut juppi veel ei ole' : 'Kõik jupid on sinu' ), note,
		parts: parts.map( id => { const p = piWith( [ id ] ) - tunedPi( S.car ), look = WHEEL_UNLOCKS[ id ] || AERO_UNLOCKS[ id ], on = partFitted( S.car, id );
			return { id, icon: tuneIcon( id ), name: tuneName( id ), fx: [ p > 0 ? `+${ p } PI` : '', fxText( id, t ).split( '\n' )[ 0 ] ].filter( Boolean ).join( '\n' ), sub: on ? t( 'Praegu: %n' ).replace( '%n', look ? tuneName( on ) : STAGES[ on - 1 ] ) : '' }; } ),
		rows, rowsTitle: t( 'Järgmised jupid' ), rowsNote: t( 'Avatud %k/%a' ).replace( '%k', open.length ).replace( '%a', TUNE_PARTS.length ), visits: [ n, WORKSHOPS.length, t( 'Töökodasid käidud' ) ],
		pi: ids => { const a = tunedPi( S.car ), b = piWith( ids ); if ( ! a || a === b ) return []; const d = document.createElement( 'b' ); d.textContent = ( b > a ? '+' : '' ) + ( b - a ) + ' PI'; return [ piBadge( S.car, a ), '→', piBadge( S.car, b ), d ]; },
		go: k => parts.length && k ? t( 'Paigalda' ) + ( parts.length > 1 ? ` (${ k })` : '' ) : t( 'Sõida edasi' ),
		no: t( 'Mitte praegu' ), garage: t( 'Ava garaaž' ),
		onGo: ids => { if ( ids.length ) installParts( ids ); shopLeave(); if ( ids.length ) { audio.vary( 'metal', 0.9, 0.2 ); game.pop( t( 'PAIGALDATUD' ), 'good', 3.5, ids.length > 3 ? t( '%n juppi' ).replace( '%n', ids.length ) : ids.map( tuneName ).join( ', ' ) ); } },
		onNo: () => { track( 'shopcard', 'no', String( parts.length ) ); shopLeave(); },
		onGarage: () => { track( 'shopcard', 'garage' ); shopCard.hide(); paused = false; openGarageFromDrive(); setGarageCat( carTunable( S.car ) ? 'wheels' : 'setup' ); },
	} );
	track( 'shopcard', 'open', String( parts.length ) );
	focusOn( shopCard.main );

}
function installParts( ids ) {

	const c = S.car;
	for ( const id of ids ) {

		if ( WHEEL_UNLOCKS[ id ] ) S.wheels[ c ] = id;
		else if ( AERO_UNLOCKS[ id ] ) S.aero[ c ] = aeroWith( S.aero[ c ], id );
		else S.engine[ c ] = { ...( S.engine[ c ] || {} ), [ partKind( id ) ]: partStage( id ) };
		track( 'shopcard', 'install', id );

	}
	store.set( 'wheels', S.wheels ); store.set( 'aero', S.aero ); store.set( 'engine', S.engine );
	respec(); engineTune(); carStale = true; syncCar(); refreshUI();

}
// out of the workshop: the car before the door, nose out, the drive goes on
function shopOut() {

	const w = shopAt; shopAt = null; if ( ! w ) return;
	const o = workshops.out( w );
	vehicle.place( o.x, o.z, o.yaw, o.y === undefined ? undefined : o.y + 1 ); bodyMotion.reset(); skids.lift();

}
function shopLeave() { if ( ! shopCard.open ) return; shopCard.hide(); paused = false; keys.clear(); shopOut(); last = performance.now(); ulWait = last + 4000; } // (a new car's notice takes Enter too: not right after this card's)
// ---- the slippery tracks (src/ice.js; Martin, 26 Dec 2026: tell the player that ordinary tyres are hopeless there and that studs go on) ----
// Once a visit, when the car first comes onto the ice or a run stands at its start line without studs: the workshop's card asks. The studs
// are lent (the Ice Stud wheel itself stays a find in the An-12's crate) and come off when the car has left the place.
function fitStuds( on ) { studLoan = on; respec(); carStale = true; syncCar(); refreshUI(); }
function iceTick() {

	if ( ! started || inMenu || spawning || paused || bench.on || shopCard.open ) return;
	const p = vehicle.pos, r = game.run, S_ = iceSiteAt( p.x, p.z, 60 );
	if ( ! S_ ) { if ( iceAsked && ! iceSiteAt( p.x, p.z, 250 ) ) { iceAsked = null; if ( studLoan ) { fitStuds( false ); toast( t( 'Naelrehvid läksid tagasi, all on jälle sinu oma rehvid' ) ); } } return; }
	if ( wheelOf( S.car ) === 'stud' || ! carTunable( S.car ) && ! carEngine( S.car ) ) return;
	if ( r ? ! ( r.T && r.T.ice && r.state === 'count' ) : ! S_.onIce( p.x, p.z ) || game.cine ) return;
	if ( r ? iceRun === r : iceAsked === S_.key ) return; // once a visit, and once for every run begun without studs
	iceAsked = S_.key; iceRun = r || null; paused = true; keys.clear(); rumbleStop(); nitroOff();
	if ( document.pointerLockElement ) document.exitPointerLock();
	shopCard.show( {
		label: t( S_.D.name ), title: t( 'Paneme naelrehvid alla?' ), note: t( 'Siin on puhas jää. Tavarehvidega on ülilibe: auto ei võta vedu, ei pööra ega pidurda. Naeltega hakkab kohe kinni. Laename need sulle selleks sõiduks.' ),
		parts: [], rows: [], ask: true, pi: () => [], go: () => t( 'Naelad alla' ), no: t( 'Ilma naelteta' ),
		onGo: () => { track( 'ice', 'studs', S_.key ); fitStuds( true ); shopLeave(); audio.vary( 'metal', 0.9, 0.2 ); game.pop( t( 'NAELAD ALL' ), 'good', 3 ); },
		onNo: () => { track( 'ice', 'own', S_.key ); shopLeave(); game.pop( t( 'ÜLILIBE' ), 'bad', 3, t( 'vaikselt gaasiga, pidurda varakult' ) ); },
	} );
	focusOn( shopCard.main );

}
// names: the choices, or how many there are and where to read them off the car's real sizes (inches, mm: wheels.js wheelSizes)
function stOpt( i, label, names, of ) {

	const n = of ? names : names.length, none = Array( n ).fill( '' );
	const real = () => { const c = [ showCar, car ].find( q => q && q.id === S.car ), z = c && c.wheelSizes; return z ? of( z ) : none; };
	return { label, values: none.map( ( _, k ) => k ), get names() { return of ? real() : names; }, get: () => stanceOf( S.car )[ i ] ?? 0, set: v => { const st = [ ...stanceOf( S.car ) ]; st[ i ] = v; S.stance[ S.car ] = st; store.set( 'stance', S.stance ); applyWheels(); } };

}

const DROP = [ 0, 0.045, 0.08 ];
let showDrop = 0, showDropNow = 0;
function applyRide() {

	// a car comes down only as far as its arches leave room for the wheels (car.js lowRoom / showRoom): lowered further, the
	// tyres stood up through the wings
	const room = car && car.id === S.car && car.real ? car.lowRoom : DROP[ S.height ];
	vehicle.rest = 0.3 - Math.min( DROP[ S.height ], room );
	showDrop = DROP[ S.height ];

}
function applyTune() {

	applyRide();
	engineTune();

}
// the pops and the old recordings' loudness follow the exhaust and the ECU; the engine voice takes the parts itself (voiceCfg)
function engineTune() {

	const e = engineOf( S.car );
	vehicle.popK = 1 + 0.4 * ( e.exhaust || 0 ) + 0.3 * ( e.ecu || 0 );
	audio.exhaust = e.exhaust || 0;

}

// How each option is drawn: cyc = value with arrows, seg = every value as a button, sw = colour chips, slider = a volume slider.
const UI = { model: 'seg', phys: 'seg', aid: 'seg', abs: 'seg', tc: 'seg', esc: 'seg', steer: 'seg', brake: 'seg', box: 'seg', car: 'cyc', color: 'sw', rim: 'sw', wsize: 'seg', wwidth: 'seg', woff: 'seg', wcam: 'seg', height: 'seg', place: 'cyc', cam: 'cyc', cfov: 'cyc', tilt: 'seg', susp: 'seg', rush: 'seg', tacho: 'seg', dof: 'seg', fps: 'seg', detail: 'cyc', sfx: 'slider', music: 'slider', dthold: 'tune', dtgas: 'tune', dtspin: 'tune', dtcap: 'tune', dtcarry: 'tune', dtpush: 'tune' };
const muteMem = {};
const pctText = v => v <= 0 ? t( 'Väljas' ) : Math.round( v * 100 ) + '%';

function cycle( key, d ) {

	const o = OPTS[ key ];
	if ( UI[ key ] === 'slider' ) { o.set( Math.max( 0, Math.min( 1, Math.round( ( o.get() + d * 0.1 ) * 20 ) / 20 ) ) ); refreshUI(); return; }
	if ( UI[ key ] === 'tune' ) { o.set( o.get() + d * o.tune.step ); refreshUI(); return; }
	const vals = o.cycle || o.values;
	const i = vals.indexOf( o.get() );
	o.set( vals[ i < 0 ? ( d > 0 ? 0 : vals.length - 1 ) : ( i + d + vals.length ) % vals.length ] );
	refreshUI();

}

// a volume row pressed with A / ENTER / a click on its name: mute it, or bring back the level it had
function toggleMute( key ) {

	const o = OPTS[ key ], v = o.get();
	if ( v > 0 ) { muteMem[ key ] = v; o.set( 0 ); } else o.set( muteMem[ key ] || 0.5 );
	refreshUI();

}

function rowClick( key, e ) {

	const o = OPTS[ key ], b = e.target.closest( '[data-i]' ), a = e.target.closest( '[data-d]' );
	if ( b ) { o.set( o.values[ + b.dataset.i ] ); refreshUI(); return; }
	if ( UI[ key ] === 'slider' ) { toggleMute( key ); return; }
	if ( UI[ key ] === 'tune' ) { if ( a ) cycle( key, + a.dataset.d ); return; }
	cycle( key, a ? + a.dataset.d : 1 );

}

function buildOpts( el, keys ) {

	el.innerHTML = '';
	for ( const k of keys ) {

		const o = OPTS[ k ], ui = UI[ k ] || 'cyc', row = document.createElement( 'div' );
		row.className = 'opt nav t-' + ui;
		row.dataset.opt = k;
		row.tabIndex = 0;
		if ( ui === 'cyc' ) row.innerHTML = '<span></span><div class="val"><i data-d="-1">‹</i><em></em><i data-d="1">›</i></div>';
		else if ( ui === 'seg' ) row.innerHTML = '<span></span><div class="seg">' + o.values.map( ( _, i ) => `<button class="sg" data-i="${i}"></button>` ).join( '' ) + '</div>';
		else if ( ui === 'sw' ) row.innerHTML = '<span></span><b class="cur"></b><div class="sws">' + o.values.map( ( _, i ) => `<button class="swc" data-i="${i}"></button>` ).join( '' ) + '</div>';
		else if ( ui === 'tune' ) row.innerHTML = `<span></span><em class="pct"></em><input type="range" min="${o.tune.min}" max="${o.tune.max}" step="${o.tune.step}">`;
		else row.innerHTML = '<span></span><em class="pct"></em><input type="range" min="0" max="100" step="5">';
		row.onclick = e => rowClick( k, e );
		if ( ui === 'slider' || ui === 'tune' ) {

			const inp = row.querySelector( 'input' );
			inp.oninput = () => { o.set( ui === 'tune' ? + inp.value : inp.value / 100 ); refreshUI(); };
			inp.onclick = e => e.stopPropagation();
			inp.onkeydown = e => e.stopPropagation();

		}

		el.append( row );

	}

}

const AIDS = [ 'aid', 'abs', 'tc', 'esc', 'steer', 'brake', 'box' ];
buildOpts( $( 'maids' ), AIDS );
buildOpts( $( 'mopts' ), isTouch ? [ 'cam', 'tilt', 'susp', 'rush', 'tacho' ] : [ 'cam', 'cfov', 'tilt', 'susp', 'rush', 'tacho' ] );
buildOpts( $( 'msound' ), [ 'music', 'sfx', 'engsnd', 'turbo' ] );
buildOpts( $( 'mgfx' ), isTouch ? [ 'lang', 'detail', 'fps' ] : [ 'lang', 'detail', 'fps', 'dof' ] );
buildOpts( $( 'paids' ), AIDS );
const DTUNES = [ 'dthold', 'dtgas', 'dtspin', 'dtcap', 'dtcarry', 'dtpush' ];
buildOpts( $( 'mdtune' ), DTUNES ); buildOpts( $( 'pdtune' ), DTUNES );
for ( const id of [ 'mdtune-reset', 'pdtune-reset' ] ) $( id ).onclick = () => { driftTune( DRIFT0 ); store.set( 'dtune', { ...DTUNE } ); refreshUI(); };
buildOpts( $( 'pdrive' ), isTouch ? [ 'cam', 'tilt', 'rush', 'tacho' ] : [ 'cam', 'cfov', 'tilt', 'rush', 'tacho' ] );
buildOpts( $( 'popts' ), [ 'car', 'color', 'rim', 'height', 'susp' ] );
buildOpts( $( 'pgfx' ), isTouch ? [ 'lang', 'detail', 'fps' ] : [ 'lang', 'detail', 'fps', 'dof' ] );
buildOpts( $( 'psound' ), [ 'music', 'sfx', 'engsnd', 'turbo' ] );
buildOpts( $( 'hopts' ), [ 'place' ] );
buildOpts( $( 'gopts-c' ), [ 'color' ] );
buildOpts( $( 'gopts-w' ), [ 'rim', 'wsize', 'wwidth', 'woff', 'wcam' ] );
// the wheel shop (19 Dec 2026): the car's own wheels, then every wheel of src/wheels.js in the order they open. A locked
// one can be looked at on the car (gwPeek). The pictures are one strip, public/wheels.webp (scripts/icons/wheels.py tiles).
for ( const id of [ null, ...WHEEL_ORDER ] ) {

	const b = document.createElement( 'button' );
	b.className = 'wcard nav'; b.dataset.w = id || '';
	b.innerHTML = id ? `<i style="background-position:${ WHEEL_IDS.indexOf( id ) / ( WHEEL_IDS.length - 1 ) * 100 }% 0"></i><b>${ WHEEL_DATA[ id ].name }</b><em></em>` : '<i class="own"></i><b></b><em></em>';
	b.onclick = () => { pickWheel( id ); focusOn( b ); };
	$( 'gwh' ).append( b );

}
// the aero parts (20 Dec 2026, evening) stand on the Upgrades page under the engine parts: the discs' row, then the splitter. One
// strip of pictures, public/aero-parts.webp, in AERO's order (scripts/icons/parts.py tiles)
const aeroPic = id => AERO.findIndex( a => a.id === id ) / ( AERO.length - 1 ) * 100;
for ( const [ slot, name, line ] of [ [ 'discs', 'Aerokettad Hiireform', 'Esiratastel: jahutavad esipidureid' ], [ 'splitter', 'Esisplitter', 'Haare kurvis, veidi rohkem õhutakistust' ] ] ) {

	const g = document.createElement( 'div' );
	g.className = 'ekind'; g.dataset.k = slot;
	g.innerHTML = `<h4>${ t( name ) }</h4><p>${ t( line ) }</p><div class="erow"></div>`;
	for ( const a of AERO.filter( q => q.slot === slot ) ) {

		const b = document.createElement( 'button' );
		b.className = 'wcard nav'; b.dataset.a = a.id; b.setAttribute( 'aria-label', aeroName( a.id ) );
		b.innerHTML = `<i class="aero" style="background-position:${ aeroPic( a.id ) }% 0"></i><b>${ t( a.name ) }</b><small class="fx"></small><em></em>`;
		b.onclick = () => { pickAero( a.id ); focusOn( b ); };
		g.lastChild.append( b );

	}
	$( 'gae' ).append( g );

}
// the daily streak's paints, wraps and stickers on the colour page: public/looks.webp, one strip in LOOK_KINDS' order (scripts/icons/looks.py)
{

	let at = 0; const all = LOOK_KINDS.reduce( ( a, K ) => a + Object.keys( K ).length, 0 );
	[ [ 'Erivärvid', 'Terve auto uues värvis' ], [ 'Kujundused', 'Muster auto värvi peale' ], [ 'Kleebised', 'Mõlemale uksele' ] ].forEach( ( [ name, line ], i ) => {

		const g = document.createElement( 'div' ); g.className = 'ekind'; g.innerHTML = `<h4>${ t( name ) }</h4><p>${ t( line ) }</p><div class="erow"></div>`;
		for ( const id in LOOK_KINDS[ i ] ) {

			const b = document.createElement( 'button' ); b.className = 'wcard nav'; b.dataset.l = id; b.dataset.i = i;
			b.innerHTML = `<i class="look" style="background-position:${ at ++ / ( all - 1 ) * 100 }% 0"></i><b>${ t( LOOK_KINDS[ i ][ id ].name ) }</b><em></em>`;
			b.onclick = () => { pickLook( i, id ); focusOn( b ); };
			g.lastChild.append( b );

		}
		$( 'glook' ).append( g );

	} );

}
// the engine parts (20 Dec 2026): six kinds, each a row of three stages. The pictures are one strip, public/engine-parts.webp
// (scripts/icons/engine.py), a row per kind and engine sort; the names and pictures follow the car (refreshUI)
const ENG_ROW = { turbo: 0, 'turbo-na': 1, 'turbo-ev': 2, exhaust: 3, 'exhaust-ev': 4, ecu: 5, weight: 6, tyres: 7, brakes: 8 };
for ( const k of ENGINE ) {

	const g = document.createElement( 'div' );
	g.className = 'ekind'; g.dataset.k = k.kind;
	g.innerHTML = '<h4></h4><p></p><div class="erow"></div>';
	for ( const n of [ 1, 2, 3 ] ) {

		const id = k.kind + n, b = document.createElement( 'button' );
		b.className = 'wcard nav'; b.dataset.e = id;
		b.innerHTML = `<i></i><b>${ STAGES[ n - 1 ] }</b><small class="fx"></small><em></em>`;
		b.onclick = () => { pickEngine( id ); focusOn( b ); };
		g.lastChild.append( b );

	}
	$( 'geng' ).append( g );

}
buildOpts( $( 'gopts' ), [ 'height', 'susp' ] );

// the garage: every car on one grid, no groups to open (Martin, 9 Dec 2026: the cars were hidden in three tabs). Each card
// says which progression it belongs to (from the start, the XP road with its level, the Tallinn badges with their count).
// Order: the cars open from the start, then the XP road by level, then the badge cars by count.
const groupOf = id => levelFor( id ) ? 'xp' : UNLOCKS.some( u => u.id === id ) ? 'badge' : townOfCar( id ) ? 'town' : streakFor( id ) ? 'streak' : poltFor( id ) ? 'polt' : rescueFor( id ) ? 'resc' : SECRET_CARS.has( id ) ? 'secret' : 'own';
const GORDER = { own: 0, streak: 1, xp: 2, badge: 3, town: 4, polt: 5, resc: 6, secret: 7 };
const garageCars = () => CAR_SPECS.filter( c => ! isHidden( c.id ) ).map( ( c, i ) => ( { id: c.id, i } ) )
	.sort( ( a, b ) => ( GORDER[ groupOf( a.id ) ] - GORDER[ groupOf( b.id ) ] ) || ( levelFor( a.id ) - levelFor( b.id ) ) || ( needFor( a.id ) - needFor( b.id ) ) || ( streakFor( a.id ) - streakFor( b.id ) ) || a.i - b.i )
	.map( c => c.id );
for ( const spec of CAR_SPECS ) {

	const b = document.createElement( 'button' );
	b.className = 'gcard nav';
	b.dataset.car = spec.id;
	b.dataset.drive = spec.drive;
	b.innerHTML = `<img src="./cars/${spec.id}.webp" alt="" loading="lazy"><b>${spec.name}</b><em class="gtrk"></em><span class="ui-bar"><i></i></span>`;
	{ const p = piBadge( spec.id ); if ( p ) b.append( p ); }
	// a click picks the car; a second click (A again) on the car already picked drives it
	b.onclick = () => { if ( b.getAttribute( 'aria-pressed' ) === 'true' && carOpen( spec.id ) ) return garageGo(); garagePick( spec.id ); focusOn( b ); };
	b._peek = () => garagePick( spec.id ); // the pad or the arrows on a card show that car at once
	$( 'gcars' ).append( b );

}
// the info panel and the loading picture keep above the grid, however many rows it wraps into
if ( window.ResizeObserver ) new ResizeObserver( () => $( 'v-garage' ).style.setProperty( '--gch', $( 'gfleet' ).offsetHeight / ( parseFloat( getComputedStyle( document.documentElement ).fontSize ) || 14 ) + 'rem' ) ).observe( $( 'gfleet' ) );
// v2 menu (11 Dec 2026): the left panel shows one category at a time (paint, setup), the fleet filters by drive layout
function setGarageCat( k ) {

	// a car with its own livery has no paint or wheel page: its setup shows
	// v4 (14 Dec 2026): the car list is the first page (Autod); Embleem opens the emblem editor; a locked car shows the list only
	if ( k === 'emblem' ) { showView( 'emblem', { push: true } ); return; }
	if ( ! [ 'cars', 'info', 'paint', 'wheels', 'engine', 'setup' ].includes( k ) ) k = 'cars';
	if ( $( 'v-garage' ).classList.contains( 'lockv' ) && k !== 'info' ) k = 'cars';
	if ( k === 'info' && ! document.body.classList.contains( 'nrw' ) && ! document.body.classList.contains( 'short' ) ) k = 'cars'; // a computer shows the card all the time
	if ( $( 'v-garage' ).classList.contains( 'nolook' ) && k === 'paint' ) k = 'setup';
	if ( $( 'v-garage' ).classList.contains( 'notune' ) && k === 'wheels' ) k = 'setup';
	if ( $( 'v-garage' ).classList.contains( 'noengine' ) && k === 'engine' ) k = 'setup';
	if ( $( 'v-garage' ).dataset.gc !== k ) document.querySelector( '#v-garage .panel .scroll' ).scrollTop = 0; // every page starts at its top, not where the car list was left
	$( 'v-garage' ).dataset.gc = k;
	for ( const b of $( 'g-cat' ).children ) { const on = b.dataset.c === k; b.classList.toggle( 'on', on ); b.setAttribute( 'aria-selected', on ); }
	for ( const sec of document.querySelectorAll( '#v-garage .panel .sec[data-c]' ) ) sec.classList.toggle( 'gc-off', sec.dataset.c !== k );

}
for ( const b of $( 'g-cat' ).children ) b.addEventListener( 'click', () => { if ( b.dataset.c !== 'emblem' ) store.set( 'gcat', b.dataset.c ); } );
for ( const b of $( 'g-cat' ).children ) b.onclick = () => setGarageCat( b.dataset.c );
function setGarageFilter( f ) { $( 'gcars' ).dataset.f = f; for ( const b of $( 'gf-chips' ).children ) b.setAttribute( 'aria-pressed', b.dataset.f === f ); }
for ( const b of $( 'gf-chips' ).children ) b.onclick = () => setGarageFilter( b.dataset.f );
function sortGarage() { const g = $( 'gcars' ); for ( const id of garageCars() ) g.append( g.querySelector( `[data-car="${id}"]` ) ); for ( const b of g.querySelectorAll( '.gcard' ) ) b.style.display = isHidden( b.dataset.car ) ? 'none' : ''; }
sortGarage();
setGarageCat( 'cars' );
setGarageFilter( 'all' );
// The garage opened from a drive (pause menu or results screen): driving off, or Back, puts you straight back on the
// street where you stopped, with the car you picked. From the main menu the button starts the drive as before.
let garageFromDrive = false;
function garageGo() { if ( ! carOpen( viewId() ) ) return; if ( viewId() !== S.car ) selectCar( viewId() ); garageFromDrive ? resumeDrive() : startGame(); }
function resumeDrive() { garageFromDrive = false; startGame( { resume: true } ); shopOut(); }
function openGarageFromDrive() { openMenu(); showView( 'garage' ); garageFromDrive = true; refreshUI(); focusContent(); }
$( 'g-go' ).onclick = garageGo;
// garage: an open car becomes the one you drive, a locked one is only shown (with what is still missing)
function garagePick( id ) {

	gwPeek = null; gaPeek = null; gePeek = null; glPeek = null;
	if ( carOpen( id ) ) selectCar( id );
	else { gview = id; track( 'set', 'peek', id ); refreshUI(); }
	warmGarage();

}
const DRIVE = { awd: '4WD', fwd: 'FWD', rwd: 'RWD' };
const hex6 = n => '#' + n.toString( 16 ).padStart( 6, '0' );
function refreshUI() {

	for ( const row of document.querySelectorAll( '.opt[data-opt]' ) ) {

		const k = row.dataset.opt, o = OPTS[ k ], ui = UI[ k ] || 'cyc', cur = o.get(), idx = o.values.indexOf( cur );
		// rims: hidden when nothing on the wheel takes paint (one-picture wheels, a fixed-livery car on its own wheels)
		const sc = showCar && showCar.id === S.car ? showCar : null, tw = sc && sc.wheelId;
		if ( k === 'rim' ) row.hidden = !! ( sc && ( sc.hasRims === false || ( carFixed( S.car ) && ! tw ) ) );
		if ( k === 'wsize' ) row.hidden = ! tw || !! WHEEL_DATA[ tw ].whole;
		if ( k === 'wwidth' ) row.hidden = ! tw;
		row.firstElementChild.textContent = t( o.label );
		if ( ui === 'cyc' ) row.querySelector( 'em' ).textContent = t( o.names[ idx ] ?? '' );
		else if ( ui === 'seg' ) row.querySelectorAll( '.sg' ).forEach( ( b, i ) => { b.textContent = t( o.names[ i ] ); b.setAttribute( 'aria-pressed', i === idx ); } );
		else if ( ui === 'sw' ) {

			const base = k === 'color' ? carColors( S.car ) : RIMS;
			row.querySelectorAll( '.swc' ).forEach( ( b, i ) => {

				const c = base[ i ], name = t( o.names[ i ] );
				b.setAttribute( 'aria-pressed', i === idx ); b.setAttribute( 'aria-label', name ); b.title = name;
				if ( typeof c === 'number' ) { b.className = 'swc'; b.style.background = hex6( c ); b.textContent = ''; }
				else if ( c === null ) { b.className = 'swc txt'; b.style.background = ''; b.textContent = name; }
				else { b.className = 'swc'; b.style.background = 'conic-gradient(#e0442e,#f4c27a,#6fd6ff,#7a5cff,#e0442e)'; b.textContent = ''; }

			} );
			row.querySelector( '.cur' ).textContent = t( o.names[ idx ] ?? '' );

		} else if ( ui === 'tune' ) {

			const inp = row.querySelector( 'input' );
			if ( document.activeElement !== inp || Math.abs( + inp.value - cur ) > 1e-6 ) inp.value = cur;
			inp.style.setProperty( '--p', ( cur - o.tune.min ) / ( o.tune.max - o.tune.min ) * 100 + '%' );
			inp.setAttribute( 'aria-label', t( o.label ) );
			row.querySelector( '.pct' ).textContent = o.tune.text( cur );

		} else {

			const inp = row.querySelector( 'input' ), v = Math.round( cur * 100 );
			if ( document.activeElement !== inp || + inp.value !== v ) inp.value = v;
			inp.style.setProperty( '--p', v + '%' );
			inp.setAttribute( 'aria-label', t( o.label ) );
			row.querySelector( '.pct' ).textContent = pctText( cur );

		}

	}

	if ( ! onTable() ) { gview = null; gwPeek = null; gaPeek = null; gePeek = null; glPeek = null; }
	const vid = viewId(), nF = tokensFound(), nAll = tokensAll();
	for ( const b of document.querySelectorAll( '.gcard' ) ) {

		const id = b.dataset.car, open = carOpen( id ), sp = specOf( id );
		b.setAttribute( 'aria-pressed', id === vid );
		b.classList.toggle( 'locked', ! open );
		// the progression the car belongs to, on every card, open or not
		const g = groupOf( id ), tk = b.querySelector( '.gtrk' );
		tk.className = 'gtrk ' + g + ( open ? ' open' : '' );
		tk.textContent = g === 'xp' ? `XP | ${t( 'level' )} ${levelFor( id )}` : g === 'badge' ? `${t( 'Märgid' )} | ${needFor( id, nAll )}` : g === 'town' ? `${townOfCar( id ).name} | ${townOfCar( id ).n}` : g === 'streak' ? `${t( 'Seeria' )} | ${streakFor( id )} ${t( 'päeva' )}` : g === 'polt' ? `Polt | ${POLT_LEVELS[ poltFor( id ) ].name[ getLang() === 'en' ? 1 : 0 ]}` : g === 'resc' ? `${t( 'Väljakutsed' )} | ${rescueFor( id ).n}` : g === 'secret' ? t( 'Salajane' ) : t( 'Algusest' );
		b.title = `${sp.name} | ${sp.hp} ${t( 'hj' )} | ${DRIVE[ sp.drive ]}`;
		// the next car to open in its group shows how far it is
		const T = townOfCar( id ), sd = streakFor( id ), sN = account.user && account.streak ? account.streak.n : 0, nextUp = ! open && ! poltFor( id ) && ( T || sd ? true :  levelFor( id ) ? ( XP_UNLOCKS.find( u => u.lv > xp.level && specOf( u.id ) ) || {} ).id === id : ( UNLOCKS.find( u => nF < needFor( u.id, nAll ) && specOf( u.id ) ) || {} ).id === id );
		const br = b.querySelector( '.ui-bar' );
		br.style.visibility = nextUp ? '' : 'hidden';
		br.classList.toggle( 'collect', ! levelFor( id ) );
		if ( nextUp ) br.firstChild.style.width = Math.min( 100, ( levelFor( id ) ? xp.total / xpFor( levelFor( id ) ) : sd ? sN / sd : T ? townCount( tokenSet(), T ) / T.n : nF / needFor( id, nAll ) ) * 100 ) + '%';

	}

	$( 'g-go' ).textContent = t( garageFromDrive ? 'Sõida edasi' : 'Sõida selle autoga' );
	$( 'gf-n' ).textContent = `${CAR_SPECS.filter( c => carOpen( c.id ) ).length} / ${CAR_SPECS.filter( c => ! isHidden( c.id ) ).length} ${t( 'avatud' )}`;
	$( 'g-carname' ).textContent = specOf( S.car ).name;

	const lockv = ! carOpen( vid );
	$( 'v-garage' ).classList.toggle( 'lockv', lockv );
	$( 'v-garage' ).classList.toggle( 'fixed', carFixed( vid ) );
	$( 'v-garage' ).classList.toggle( 'nolook', NO_LOOK.has( vid ) );
	{

		const on = lookOf( lookNow( S.car ) );
		for ( const b of $( 'glook' ).querySelectorAll( '.wcard' ) ) {

			const i = + b.dataset.i, id = b.dataset.l, open = lookIsOpen( i, id );
			b.setAttribute( 'aria-pressed', on[ i ] === id || !! ( glPeek && glPeek[ 1 ] === id ) ); b.classList.toggle( 'locked', ! open );
			srcTag( b, { src: 'streak', d: giftDay( LOOK_KIND[ i ], id ) }, open );
			if ( open && on[ i ] === id ) b.querySelector( 'em' ).textContent = t( 'Peal' );

		}
		$( 'glook-info' ).textContent = glPeek ? lockText( { src: 'streak', d: giftDay( LOOK_KIND[ glPeek[ 0 ] ], glPeek[ 1 ] ) } ) : '';
		if ( glPeek ) $( 'glook' ).querySelectorAll( '.ekind' )[ glPeek[ 0 ] ].append( $( 'glook-info' ) );

	}
	$( 'v-garage' ).classList.toggle( 'notune', ! carTunable( vid ) );
	$( 'v-garage' ).classList.toggle( 'noengine', ! carEngine( vid ) );
	if ( carEngine( vid ) ) {

		const on = engineOf( vid ), sp = specOf( vid ), sort = engineSort( sp );
		for ( const g of $( 'geng' ).querySelectorAll( '.ekind' ) ) {

			const k = ENGINE.find( q => q.kind === g.dataset.k );
			g.children[ 0 ].textContent = t( engineName( k, sp ) );
			g.children[ 1 ].textContent = t( sort === 'ev' && k.evLine || k.line );
			const y = ( ENG_ROW[ k.kind + '-' + sort ] ?? ENG_ROW[ k.kind ] ) / 8 * 100;
			for ( const b of g.querySelectorAll( '.wcard' ) ) {

				const id = b.dataset.e, n = partStage( id ), open = engineIsOpen( id ), is = on[ k.kind ] === n;
				b.firstChild.style.backgroundPosition = `${ ( n - 1 ) * 50 }% ${ y }%`;
				b.setAttribute( 'aria-pressed', !! ( is || gePeek === id ) );
				b.setAttribute( 'aria-label', partName( id, vid ) );
				b.classList.toggle( 'locked', ! open );
				srcTag( b, ENGINE_UNLOCKS[ id ], open ); fxLine( b, vid, id );
				if ( open ) b.querySelector( 'em' ).textContent = t( is ? 'Peal' : 'Sinu oma' );

			}

		}
		const u = gePeek && ENGINE_UNLOCKS[ gePeek ];
		$( 'geng-info' ).textContent = u ? lockText( u ) : '';
		if ( u ) $( 'geng' ).querySelector( `[data-k=${ partKind( gePeek ) }]` ).append( $( 'geng-info' ) ); // under the row it is about

	}
	{

		const on = aeroOf( S.car );
		for ( const b of $( 'gae' ).querySelectorAll( '.wcard' ) ) {

			const id = b.dataset.a, open = aeroIsOpen( id ), fits = aeroFits( vid, id );
			b.classList.toggle( 'nofit', ! fits ); b.disabled = ! fits;
			b.setAttribute( 'aria-pressed', !! ( on[ id ] || gaPeek === id ) );
			b.classList.toggle( 'locked', ! open );
			srcTag( b, AERO_UNLOCKS[ id ], open ); fxLine( b, vid, id );
			if ( ! fits ) { b.querySelector( 'em' ).textContent = t( 'Sellele autole ei sobi' ); b.querySelector( 'small.fx' ).textContent = ''; }
			else if ( open ) b.querySelector( 'em' ).textContent = on[ id ] ? t( 'Peal' ) : t( 'Sinu oma' );

		}
		const u = gaPeek && AERO_UNLOCKS[ gaPeek ];
		$( 'gae-info' ).textContent = ! u ? '' : lockText( u );
		if ( u ) $( 'gae' ).querySelector( `[data-k=${ aeroSlot( gaPeek ) }]` ).append( $( 'gae-info' ) ); // under the row it is about

	}
	{

		const cur = gwPeek || wheelOf( S.car );
		for ( const b of $( 'gwh' ).children ) {

			const id = b.dataset.w || null, open = ! id || wheelIsOpen( id ), u = id && WHEEL_UNLOCKS[ id ];
			b.setAttribute( 'aria-pressed', id === ( cur || null ) );
			b.classList.toggle( 'locked', ! open );
			if ( ! id ) { b.querySelector( 'b' ).textContent = t( 'Tehase' ); b.querySelector( 'i' ).style.backgroundImage = `url(./cars/${ S.car }.webp)`; }
			if ( ! id ) { const e = b.querySelector( 'em' ); e.textContent = t( 'Auto enda veljed' ); delete e.dataset.src; } else srcTag( b, u, open );

		}
		const u = gwPeek && WHEEL_UNLOCKS[ gwPeek ];
		$( 'gwh-info' ).textContent = ! u ? '' : lockText( u );

	}
	setGarageCat( $( 'v-garage' ).dataset.gc || 'cars' );
	document.body.classList.toggle( 'carfixed', carFixed( S.car ) );
	if ( lockv && levelFor( vid ) ) {

		const L = levelFor( vid ), need = xpFor( L );
		$( 'gl-txt' ).textContent = `${t( 'Level' )} ${xp.level} / ${L}`;
		$( 'gl-bar' ).style.width = Math.min( 100, xp.total / need * 100 ) + '%';
		$( 'gl-sub' ).textContent = t( 'Veel %n XP-d. XP-d annavad sõidetud kilomeetrid, driftid, hüpped, võidusõidud, rekordid, märgid ja vaatekohad.' ).replace( '%n', ( need - xp.total ).toLocaleString( 'et-EE' ) );

	} else if ( lockv && poltFor( vid ) ) {

		// a Polt car: the courier level it comes with, how many deliveries are done and the rating it asks for
		const L = POLT_LEVELS[ poltFor( vid ) ], I = career.poltInfo(), en = getLang() === 'en' ? 1 : 0;
		$( 'gl-txt' ).textContent = `Polt | ${L.name[ en ]} | ${Math.min( I.n, L.n )} / ${L.n} ${t( 'tellimust' )}`;
		$( 'gl-bar' ).style.width = Math.min( 100, I.n / L.n * 100 ) + '%';
		$( 'gl-sub' ).textContent = t( 'Polti kulleri auto. Vii kohale %n tellimust ja hoia kulleri reiting vähemalt %r tärni peal. Tellimuse saad, kui peatud söögikoha ees, või lehelt Sõida > Polt.' ).replace( '%n', L.n ).replace( '%r', ( L.rate || 0 ).toFixed( 1 ).replace( '.', en ? '.' : ',' ) );

	} else if ( lockv && rescueFor( vid ) ) {

		const R = rescueFor( vid ), n = rescue.book.done( R.site );
		$( 'gl-txt' ).textContent = `${n} / ${R.n} ${t( 'väljakutset' )}`;
		$( 'gl-bar' ).style.width = Math.min( 100, n / R.n * 100 ) + '%';
		$( 'gl-sub' ).textContent = t( R.site === 'fire' ? 'Sõida Lilleküla päästekomando garaaži (Paldiski mnt 47) ja lahenda %n väljakutset. Pärast seda on päästeauto sinu garaažis.' : 'Sõida Tallinna Kiirabi garaaži (Retke tee 1) ja lahenda %n väljakutset. Pärast seda on kiirabiauto sinu garaažis.' ).replace( '%n', R.n );

	} else if ( lockv && streakFor( vid ) ) {

		const d = streakFor( vid ), n = account.user && account.streak ? account.streak.n : 0;
		$( 'gl-txt' ).textContent = `${n} / ${d} ${t( 'päeva' )}`;
		$( 'gl-bar' ).style.width = Math.min( 100, n / d * 100 ) + '%';
		$( 'gl-sub' ).textContent = t( account.user ? 'Ava mäng iga päev. 30 päeva seerias saad selle auto %n. päeval.' : 'Logi sisse ja ava mäng iga päev. 30 päeva seerias saad selle auto %n. päeval.' ).replace( '%n', d );

	} else if ( lockv && townOfCar( vid ) ) {

		const T = townOfCar( vid ), n = townCount( tokenSet(), T );
		$( 'gl-txt' ).textContent = `${n} / ${T.n} ${t( T.unit )}`;
		$( 'gl-bar' ).style.width = n / T.n * 100 + '%';
		$( 'gl-sub' ).textContent = t( T.id === 'keila' ? 'Korja kokku kümme Keila vapiga märki: kuus on linnas, neli linna ümber. Minikaardile ilmuvad nad 300 m kauguselt.' : 'Korja kokku kümme Paldiski vapiga märki: kuus on linnas, neli linna ümber. Minikaardile ilmuvad nad 300 m kauguselt.' );

	} else if ( lockv ) {

		const need = needFor( vid, nAll );
		$( 'gl-txt' ).textContent = `${nF} / ${need} ${t( 'Tallinna märki' )}`;
		$( 'gl-bar' ).style.width = Math.min( 100, nF / need * 100 ) + '%';
		$( 'gl-sub' ).textContent = t( 'Veel %n märki puudu. Märgid hõljuvad üle linna, minikaardile ilmuvad nad 300 m kauguselt.' ).replace( '%n', need - nF );

	}

	if ( lockv && dealerBrand( vid ) ) { const b = dealerBrand( vid ), [ a, n ] = brandCount( b ); $( 'gl-sub' ).textContent += ' ' + t( 'Või käi kõigis %b esindustes: %a/%n.' ).replace( '%b', b ).replace( '%a', a ).replace( '%n', n ); } // the second road to it (src/dealers.js)
	$( 'gl-pay' ).hidden = ! ( lockv && payPrice && ! account.paid );
	if ( payPrice ) $( 'gl-pay' ).textContent = `${t( 'Ava kõik autod' )} | ${payPrice}`;

	const sp = specOf( vid );
	$( 'ci-name' ).textContent = sp.name;
	{ const p = piBadge( sp.id, tunedPi( sp.id ) ), box = $( 'ci-pi' ); box.hidden = ! p; if ( p ) box.firstElementChild.replaceChildren( p ); }
	// the car card (src/car-info.js): on a computer over the picture, on a phone on its own page of the sheet (Andmed)
	{

		const en = getLang() === 'en', I = CAR_INFO[ sp.id ];
		$( 'ci-tag' ).textContent = $( 'gn-tag' ).textContent = [ I && I.year, I && I.engine[ en ? 1 : 0 ], DRIVE[ sp.drive ] ].filter( Boolean ).join( ' | ' );
		$( 'ci-desc' ).textContent = $( 'gn-desc' ).textContent = I ? I.story[ en ? 1 : 0 ] : '';
		$( 'ci-fig' ).innerHTML = $( 'gn-fig' ).innerHTML = carFigures( sp, en ).map( f => `<div><dt>${ t( f[ 0 ] ) }</dt><dd><b>${ f[ 1 ] }</b> ${ t( f[ 2 ] ) }${ f[ 3 ] ? `<small>${ f[ 3 ] }</small>` : '' }</dd></div>` ).join( '' );

	}
	$( 'go-sub' ).textContent = specOf( S.car ).name + ' | ' + t( placeName( S.place ) );
	$( 'u-sound' ).classList.toggle( 'off', S.music <= 0 && S.sfx <= 0 );
	for ( const v of document.querySelectorAll( '[data-mp] .vl' ) ) { v.value = Math.round( S.music * 100 ); v.style.setProperty( '--p', S.music * 100 + '%' ); }
	if ( inMenu && ( onTable() || showCar ) && ( ! showCar || showCar.id !== viewId() ) ) makeShowCar();
	const cv = S.colors[ S.car ];
	if ( typeof cv === 'string' ) $( 'g-color' ).value = cv;
	try { $( 'g-plate' ).value = localStorage.getItem( 'tsoit2.plate.' + S.car ) || ''; } catch { /* private mode */ }

}

// ---------- menu navigation with keyboard / gamepad ----------
// One focus list for the menu (or the pause menu): every .nav element that is on screen. A race in the list shows
// its preview in the detail pane as soon as it is focused (desktop); on a phone the detail is a page of its own.
let focusIdx = 0;
let intro = null; // the race, place or record shown in the detail pane of the races screen
const isNarrow = () => document.body.classList.contains( 'nrw' );
const isShown = el => el.offsetParent !== null;
function navRoot() {

	if ( hub && hub.open ) return $( 'results' );
	if ( shopCard.open ) return shopCard.el;
	if ( benchRes && ! benchRes.hidden ) return benchRes;
	if ( paused ) return $( 'pause' );
	if ( ! $( 'signask' ).hidden ) return $( 'signask' ); // a card over the menu (the streak, the sign-in, a class): the arrows and the pad stay in it
	if ( ! inMenu ) return null;
	if ( document.body.classList.contains( 'detail-open' ) ) return $( menuView === 'boards' ? 'lb-detail' : 'ev-detail' );
	return $( 'menu' );

}

// The focus box: one loud frame around the thing the arrows, the stick or the D-pad are on. It is drawn over everything and
// slides from item to item, so the eye can follow it. Shown while the keyboard or the pad steers (`navKeys( true )`); the
// mouse and touch put it away.
const focusBox = $( 'focusbox' );
let navOn = false;
function navKeys( on ) { if ( on !== navOn ) { navOn = on; document.body.classList.toggle( 'navkeys', on ); } }
addEventListener( 'pointermove', e => { if ( navOn && ( Math.abs( e.movementX ) + Math.abs( e.movementY ) > 3 || e.pointerType === 'touch' ) ) navKeys( false ); } );
addEventListener( 'pointerdown', () => navKeys( false ) );
( function trackFocus() {

	requestAnimationFrame( trackFocus );
	const root = navOn && ( inMenu || paused ) ? navRoot() : null, el = root && root.querySelector( '.nav.focus' );
	if ( ! el ) { focusBox.classList.remove( 'on' ); return; }
	// a slanted picture panel under the frame is always the big one (Martin, 15 Dec 2026: with the pad Ringrajad, Sprint and
	// Drift stayed small: a mouse resting over the row took the big panel back whenever the panels moved under it)
	if ( el._on && ! el.classList.contains( 'on' ) ) el._on();
	// the frame takes the item's own shape (Martin, 15 Dec 2026: on the slanted mode panels of the main menu it stood as an
	// upright box round them): its untransformed size, its skew or turn about its centre, its corner radius
	const r = el.getBoundingClientRect(), g = Math.max( 3, innerHeight * 0.005 ), cs = getComputedStyle( el );
	const tf = cs.transform && cs.transform !== 'none' && el.offsetWidth ? cs.transform : '';
	const w = ( tf ? el.offsetWidth : r.width ) + g * 2, h = ( tf ? el.offsetHeight : r.height ) + g * 2;
	const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
	focusBox.style.transform = `translate(${( cx - w / 2 ).toFixed( 1 )}px,${( cy - h / 2 ).toFixed( 1 )}px)${tf ? ' ' + tf : ''}`;
	focusBox.style.width = w.toFixed( 1 ) + 'px'; focusBox.style.height = h.toFixed( 1 ) + 'px';
	const rad = parseFloat( cs.borderTopLeftRadius ) || 0;
	focusBox.style.borderRadius = rad ? ( rad + g ).toFixed( 1 ) + 'px' : '2px';
	if ( ! focusBox.classList.contains( 'on' ) ) { focusBox.style.transition = 'none'; focusBox.classList.add( 'on' ); void focusBox.offsetWidth; focusBox.style.transition = ''; }

} )();

// a text field in the menu: typing stays in the field, up / down move on to the next thing, Escape lets go of the field
function fieldKey( e ) {

	if ( e.code === 'ArrowUp' || e.code === 'ArrowDown' ) { e.target.blur(); return; }
	if ( e.code === 'Escape' ) e.target.blur();
	e.stopPropagation();

}

function navItems() { const root = navRoot(); return root ? [ ...root.querySelectorAll( '.nav' ) ].filter( isShown ) : []; }
// The item the frame is on, found by its class and not only by its index: picking a car in the garage shows or hides the
// paint and setup rows above the grid (open vs locked car), which shifts every index after it. Going by the stale index sent
// the arrows to a card several places away (Martin, 14 Dec 2026).
function focusNow( items ) { const i = items.findIndex( e => e.classList.contains( 'focus' ) ); if ( i >= 0 ) focusIdx = i; return items[ focusIdx ]; }

function moveFocus( d ) {

	const items = navItems();
	if ( ! items.length ) return;
	if ( d ) focusNow( items );
	focusIdx = ( focusIdx + d + items.length ) % items.length;
	for ( const el of document.querySelectorAll( '.nav.focus' ) ) el.classList.remove( 'focus' ); // also marks left on things since hidden
	items[ focusIdx ].classList.add( 'focus' );
	const el = items[ focusIdx ];
	el.scrollIntoView( { block: 'nearest', inline: 'nearest' } );
	if ( d && el._peek && ! isNarrow() ) el._peek();

}

// Up, down, left, right go to the nearest thing in that direction on the screen (not the next one in document order): the
// item whose near edge is closest, and of those the one most in line with where the focus is now.
function moveDir( dx, dy ) {

	const items = navItems(), cur = focusNow( items );
	if ( ! cur || ! cur.classList.contains( 'focus' ) ) return moveFocus( 0 );
	// the streak's page (src/streak.js): up from the row is the chosen day's button, down from it the chosen day again
	if ( dy && menuView === 'streak' ) { const go = cur.classList.contains( 'sk-t' ) && dy < 0 ? document.querySelector( '.sk-acts .nav' ) : cur.closest( '.sk-acts' ) && dy > 0 ? streak.at() : null; if ( go ) return focusOn( go ); }
	// the garage's car grid: up / down go to the card straight above / below in the same column, also one scrolled out of the
	// list (Martin, 19 Dec 2026: up from any card jumped to the drive button in the far corner and there was no way back, the
	// frame "moved at random"; that shortcut dated from the one-row strip of 9 Dec). Below a short last row: the last card.
	// Past the bottom row: the drive button. Up from the top row falls through to the tabs above the grid.
	if ( dy && cur.dataset.car && menuView === 'garage' ) {

		const a = cur.getBoundingClientRect(), cards = [ ...cur.parentElement.querySelectorAll( '.gcard' ) ].filter( isShown );
		let n = null, ng = Infinity;
		for ( const el of cards ) {

			if ( el === cur ) continue;
			const b = el.getBoundingClientRect();
			if ( Math.min( a.right, b.right ) - Math.max( a.left, b.left ) < Math.min( a.width, b.width ) * 0.5 ) continue; // another column
			const gap = dy > 0 ? b.top - a.bottom : a.top - b.bottom;
			if ( gap > - a.height * 0.5 && gap < ng ) { ng = gap; n = el; }

		}
		const last = cards[ cards.length - 1 ];
		if ( ! n && dy > 0 && last && last !== cur && last.getBoundingClientRect().top > a.bottom - a.height * 0.5 ) n = last;
		if ( n ) { focusOn( n ); if ( n._peek && ! isNarrow() ) n._peek(); return; }
		if ( dy > 0 && isShown( $( 'g-go' ) ) ) return focusOn( $( 'g-go' ) );

	}
	// the pause menu's button list wraps round: up from the top goes to the bottom, down from the bottom to the top (Martin, 14 Dec 2026)
	const acts = dy && cur.closest( '#p-main .acts' );
	if ( acts ) {

		const list = [ ...acts.querySelectorAll( '.nav' ) ].filter( isShown ), i = list.indexOf( cur );
		if ( dy < 0 && i === 0 ) return focusOn( list[ list.length - 1 ] );
		if ( dy > 0 && i === list.length - 1 ) return focusOn( list[ 0 ] );

	}

	const a = cur.getBoundingClientRect();
	let best = null, bc = Infinity;
	for ( const el of items ) {

		if ( el === cur ) continue;
		const b = el.getBoundingClientRect();
		if ( ! b.width || ! b.height ) continue;
		if ( scrolledOut( el, b, cur ) ) continue;
		const gap = dx > 0 ? b.left - a.right : dx < 0 ? a.left - b.right : dy > 0 ? b.top - a.bottom : a.top - b.bottom;
		if ( gap < - Math.min( dx ? a.width : a.height, dx ? b.width : b.height ) * 0.5 ) continue; // not in that direction
		const off = dx ? Math.max( 0, Math.max( a.top, b.top ) - Math.min( a.bottom, b.bottom ) ) : Math.max( 0, Math.max( a.left, b.left ) - Math.min( a.right, b.right ) );
		const mid = dx ? Math.abs( ( a.top + a.bottom ) - ( b.top + b.bottom ) ) / 2 : Math.abs( ( a.left + a.right ) - ( b.left + b.right ) ) / 2;
		const cost = Math.max( 0, gap ) + off * 4 + ( off ? 80 : 0 ) + mid * 0.15;
		if ( cost < bc ) { bc = cost; best = el; }

	}

	if ( ! best ) return;
	focusOn( best );
	if ( best._peek && ! isNarrow() ) best._peek();

}

// An item scrolled out of sight in a list the focus is not in: no target for the arrows (down from the garage's drive button
// landed on a car card hidden below the list's edge, 19 Dec 2026). Inside the focus's own list such items stay targets, the
// list scrolls to them.
function scrolledOut( el, b, cur ) {

	for ( let p = el.parentElement; p && p !== document.body; p = p.parentElement ) {

		if ( p.scrollHeight <= p.clientHeight + 1 && p.scrollWidth <= p.clientWidth + 1 ) continue;
		const cs = getComputedStyle( p );
		if ( ! /auto|scroll|hidden/.test( cs.overflowX + cs.overflowY ) ) continue;
		if ( p.contains( cur ) ) return false;
		const r = p.getBoundingClientRect();
		if ( b.bottom <= r.top + 1 || b.top >= r.bottom - 1 || b.right <= r.left + 1 || b.left >= r.right - 1 ) return true;

	}
	return false;

}

function focusOn( el ) { const items = navItems(); focusIdx = Math.max( 0, items.indexOf( el ) ); moveFocus( 0 ); }

// where the focus starts when a screen opens: the thing the screen is about, not the tabs above it
function focusContent() {

	const scr = document.querySelector( '#menu .screen.on' );
	if ( ! scr ) return moveFocus( 0 );
	const list = [ ...scr.querySelectorAll( '.nav' ) ].filter( isShown );
	const el = menuView === 'streak' ? streak.at() : menuView === 'garage' ? scr.querySelector( '.gcard[aria-pressed=true]' ) : list.find( e => e.getAttribute( 'role' ) !== 'tab' && e.id !== 'hub-streak' ) || list[ 0 ]; // Enter on a fresh menu drives, it does not open the streak
	focusOn( el );

}

function navSide( d ) {

	const el = focusNow( navItems() );
	if ( ! el ) return;
	if ( el._side ) return el._side( d ); // a row that handles left / right itself (the controller page's sliders)
	if ( el.closest( '.mplayer, .hub-tiles, .cr-cars, .cr-grid, .rs-acts, #ev-list, .hub-main' ) ) return moveDir( d, 0 );
	if ( el.dataset.opt ) return cycle( el.dataset.opt, d );
	if ( el.closest( '#tabs, #util' ) ) return moveDir( d, 0 ); // the top bar: the frame only moves, A / Enter opens the section
	if ( el.getAttribute( 'role' ) === 'tab' ) {

		const tabs = [ ...el.parentElement.querySelectorAll( '[role=tab]' ) ].filter( isShown ), n = tabs[ tabs.indexOf( el ) + d ];
		if ( n ) { n.click(); focusOn( n ); } else moveDir( d, 0 );
		return;

	}

	if ( el.classList.contains( 'disc' ) ) return moveDir( d, 0 ); // the free-roam tile beside the discipline tabs
	// the garage's drive button: right goes back to the car picked in the grid (it stands alone under the car, nothing beside it)
	if ( el.id === 'g-go' ) { const c = d > 0 && document.querySelector( '#gcars .gcard[aria-pressed=true]' ); return c && isShown( c ) ? focusOn( c ) : moveDir( d, 0 ); }
	// the slanted picture panels (home: Live linn, Võistlused, Polt; the race pick): left / right walk them in their order
	// (Martin, 15 Dec 2026: the arrows and the pad did nothing there); past the ends the frame moves on to whatever is beside
	if ( el.classList.contains( 'hp' ) ) {

		const ps = [ ...el.parentElement.querySelectorAll( '.hp' ) ].filter( isShown ), n = ps[ ps.indexOf( el ) + d ];
		return n ? focusOn( n ) : moveDir( d, 0 );

	}
	// the car grid: left / right walk the cars in their order, on into the next row and round from the last to the first
	// (Martin, 14 Dec 2026); the card reached shows its car (_peek)
	if ( el.dataset.car ) {

		const cars = [ ...el.parentElement.querySelectorAll( '.gcard' ) ].filter( isShown ), n = cars[ ( cars.indexOf( el ) + d + cars.length ) % cars.length ];
		focusOn( n ); if ( n._peek && ! isNarrow() ) n._peek();
		return;

	}
	// races and leaderboards: right goes from the list to the detail, left comes back
	const md = el.closest( '.md-list, .md-detail' );
	if ( md && md.classList.contains( 'md-list' ) && d > 0 ) { const x = [ ...md.parentElement.querySelector( '.md-detail' ).querySelectorAll( '.nav' ) ].filter( isShown ).find( e => ! e.classList.contains( 'dback' ) ); if ( x ) focusOn( x ); }
	else if ( md && md.classList.contains( 'md-detail' ) && d < 0 ) { const s = md.parentElement.querySelector( '.md-list [aria-pressed=true]' ); if ( s ) focusOn( s ); }

}

// A / Enter on the focused item. On a car card in the garage it takes that car and moves the frame to the drive button, the
// next A drives off (Martin, 19 Dec 2026); a locked car's card goes to its unlock button when there is one.
function navOk() {

	const el = focusNow( navItems() );
	if ( ! el ) return;
	if ( el.dataset.car && menuView === 'garage' && inMenu && ! paused ) {

		garagePick( el.dataset.car );
		const go = [ $( 'g-go' ), $( 'gl-pay' ) ].find( isShown );
		if ( go ) focusOn( go );
		return;

	}
	el.click();

}

// Q / E, LB / RB: the next tab of the screen (race kind, leaderboard group, settings page)
function cycleTabs( d ) {

	let list = null;
	if ( paused ) list = pauseAt === 'settings' ? $( 'ps-tabs' ) : null;
	else if ( inMenu ) list = { modes: $( 'ev-tabs' ), boards: $( 'lb-tabs' ), settings: $( 'st-tabs' ), career: $( 'cr-tabs' ) }[ menuView ] || null;
	if ( ! list || ! isShown( list ) ) return;
	const tabs = [ ...list.querySelectorAll( '[role=tab]' ) ], i = Math.max( 0, tabs.findIndex( b => b.getAttribute( 'aria-selected' ) === 'true' ) );
	tabs[ ( i + d + tabs.length ) % tabs.length ].click();

}

// tabs: list = the tablist, panes = { tab id: element }. Returns a function that selects a tab by id.
function initTabs( list, panes, onSel ) {

	const sel = id => {

		for ( const b of list.querySelectorAll( '[role=tab]' ) ) b.setAttribute( 'aria-selected', b.dataset.t === id );
		for ( const [ k, el ] of Object.entries( panes ) ) el.classList.toggle( 'on', k === id );
		if ( onSel ) onSel( id );

	};

	list.addEventListener( 'click', e => { const b = e.target.closest( '[role=tab]' ); if ( b && b.dataset.t ) sel( b.dataset.t ); } );
	return sel;

}

// ---------- music player (the pause menu and the sound settings) ----------
// One markup for all of them; the HUD player (#mp) has the size button and the resize corner on top.
const svg = ( d, line ) => `<svg viewBox="0 0 24 24" ${line ? 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"' : 'fill="currentColor"'} aria-hidden="true">${d}</svg>`;
const MPI = {
	prev: svg( '<path d="M5 5h2.5v14H5zM20 5v14L9 12z"/>' ),
	next: svg( '<path d="M16.5 5H19v14h-2.5zM4 5l11 7-11 7z"/>' ),
	play: svg( '<path d="M7 4l13 8-13 8z"/>' ),
	pause: svg( '<path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"/>' ),
	shuf: svg( '<path d="M3 7h3.5l7 10H20M17 14l3 3-3 3M3 17h3.5l2-2.8M12.2 9.6L13.5 7H20M17 4l3 3-3 3"/>', true ),
	list: svg( '<path d="M4 6h16M4 12h16M4 18h9"/><path d="M17 16l4 2.5-4 2.5z" fill="currentColor" stroke="none"/>', true ),
	vol: svg( '<path d="M3 9v6h4l5 4V5L7 9z"/><path d="M15.5 8.5a5 5 0 010 7" fill="none" stroke="currentColor" stroke-width="2"/>' ),
	open: svg( '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>', true ),
	close: svg( '<path d="M20 10h-6V4M4 14h6v6M14 10l6-6M10 14l-6 6"/>', true ),
};
for ( const el of document.querySelectorAll( '[data-mp]' ) ) {

	const hud = el.id === 'mp', n = hud ? ' tabindex="-1"' : ' class="nav"', btn = ( a, press ) => `<button${n} data-a="${a}"${press ? ' aria-pressed="false"' : ''}>${MPI[ a ]}</button>`;
	el.innerHTML = ( hud ? '<div class="in">' : '' ) + '<img alt="" width="64" height="64"><div class="meta"><small></small><b></b></div>'
		+ '<div class="seek"><span class="t0">0:00</span><input type="range" class="sk" min="0" max="1000" value="0" tabindex="-1"><span class="t1">0:00</span></div>'
		+ '<div class="ctl">' + btn( 'shuf', true ) + btn( 'prev' ) + btn( 'play' ) + btn( 'next' ) + btn( 'list', true ) + '</div>'
		+ '<div class="vol">' + MPI.vol + '<input type="range" class="vl" min="0" max="100" step="5" tabindex="-1"></div>'
		+ '<div class="pl" data-free><h4></h4><div class="rows"></div></div>'
		+ ( hud ? '<button class="tog" data-a="size" tabindex="-1"></button></div><i class="line"></i><i class="grip"></i>' : '' );
	const sk = el.querySelector( '.sk' ), vl = el.querySelector( '.vl' );
	// the time line: the song jumps when the thumb is let go, the clock follows the thumb meanwhile
	sk.oninput = () => { sk.dataset.hold = 1; setProgress( el, sk.value / 1000, audio.mel ? audio.mel.duration : 0 ); };
	sk.onchange = () => { delete sk.dataset.hold; audio.seek( sk.value / 1000 ); sk.blur(); };
	vl.oninput = () => { OPTS.music.set( vl.value / 100 ); refreshUI(); };
	vl.onchange = () => vl.blur(); // the arrow keys go back to the car
	for ( const i of [ sk, vl ] ) { i.onkeydown = e => { e.preventDefault(); e.stopPropagation(); }; i.onclick = e => e.stopPropagation(); }
	el.querySelector( '.pl' ).addEventListener( 'wheel', e => e.stopPropagation(), { passive: true } );

}

document.addEventListener( 'click', e => {

	const b = e.target.closest( '[data-mp] button' ), el = b && b.closest( '[data-mp]' );
	if ( ! b ) return;
	audio.unlock();
	if ( el.id === 'mp' ) b.blur(); // SPACE must stay the handbrake, not press the button again
	const a = b.dataset.a;
	if ( ( b.dataset.f || a === 'next' || a === 'prev' || a === 'play' ) && gigHolds() ) return;
	if ( b.dataset.f ) audio.playTrack( b.dataset.f );
	else if ( a === 'size' ) mpToggle();
	else if ( a === 'next' ) audio.nextTrack( true );
	else if ( a === 'prev' ) audio.prevTrack();
	else if ( a === 'play' ) audio.togglePlay();
	else if ( a === 'shuf' ) { audio.setShuffle( ! audio.shuffle ); toast( t( audio.shuffle ? 'Juhuslik järjestus sees' : 'Lood järjest' ) ); }
	else if ( a === 'list' ) { el.classList.toggle( 'list' ); updateMiniPlayer(); if ( el.classList.contains( 'list' ) ) { const on = el.querySelector( '.pl .on' ); if ( on ) on.scrollIntoView( { block: 'nearest' } ); } }

} );

function setPaused( on ) {

	if ( shopCard.open ) { if ( ! on ) shopLeave(); return; } // the workshop's card holds the game; leaving it is the street
	if ( hub && hub.open ) { if ( ! on ) resultsEnd(); return; } // the results screen holds the game; leaving it is free roam
	if ( on && bench.on ) { benchStop(); return; } // ESC / Start during the benchmark ends it
	if ( benchRes && ! benchRes.hidden ) { benchClose(); return; } // its result card holds the game like the results screen
	if ( ! started || inMenu || spawning && on ) return;
	paused = on;
	if ( on ) { rumbleStop(); nitroOff(); }
	if ( on && document.pointerLockElement ) document.exitPointerLock();
	$( 'pause' ).style.display = on ? 'block' : 'none';
	document.body.classList.toggle( 'p-open', on );
	if ( on ) { clearTimeout( npT ); $( 'np' ).classList.remove( 'on' ); updateMiniPlayer(); }
	$( 'p-where' ).textContent = game.run ? ( game.run.T || game.run.S || game.run.Z || game.run ).name : career.districtOf( vehicle.pos.x, vehicle.pos.z );
	$( 'p-restart' ).style.display = game.run ? '' : 'none';
	$( 'p-stop' ).style.display = game.run || career.onOrder ? '' : 'none'; // an order can be given up here: the map takes nobody away from it
	$( 'p-stop' ).textContent = t( game.run || ! career.onOrder ? 'Lõpeta režiim' : 'Loobu tellimusest' ) + ( ! game.run && career.courier ? ' (1 ★)' : '' );
	keys.clear();
	if ( on ) { pauseView( 'main', 'p-resume' ); refreshUI(); } else {

		if ( pendingPlace !== null ) { goPlace( pendingPlace ); pendingPlace = null; }
		last = performance.now();

	}

}

// the pause menu: the main list (Jätka first and focused); Seaded (with tabs) and Heli are pages of their own
let pauseAt = 'main';
const setPsTab = initTabs( $( 'ps-tabs' ), { drive: $( 'ps-drive' ), car: $( 'ps-car' ), gfx: $( 'ps-gfx' ) } );
setPsTab( 'drive' );
function pauseView( v, focusId ) {

	pauseAt = v;
	for ( const [ id, n ] of [ [ 'p-main', 'main' ], [ 'pv-settings', 'settings' ], [ 'pv-sound', 'sound' ], [ 'pv-ctl', 'ctl' ], [ 'pv-dev', 'dev' ] ] ) $( id ).style.display = v === n ? 'flex' : 'none';
	$( 'p-back' ).style.display = v === 'main' ? 'none' : '';
	$( 'p-title' ).textContent = t( v === 'settings' ? 'Seaded' : v === 'sound' ? 'Heli' : v === 'ctl' ? 'Kontroller' : v === 'dev' ? 'Kaardiviga' : 'Paus' );
	if ( v === 'ctl' ) ctlUI.refresh();
	$( 'pause' ).classList.toggle( 'wide', v === 'ctl' );
	$( 'p-scroll' ).scrollTop = 0;
	if ( v !== 'main' ) refreshUI();
	const el = focusId ? $( focusId ) : null;
	focusOn( el || navItems().find( e => e.getAttribute( 'role' ) !== 'tab' ) );

}

// back one level: a sub page returns to the main list, the main list resumes the drive
function pauseBack() { if ( shopCard.open ) return shopCard.fresh ? undefined : shopLeave(); if ( hub && hub.open ) return resultsEnd(); if ( pauseAt === 'dev' ) return setPaused( false ); if ( pauseAt !== 'main' ) pauseView( 'main', 'p-' + pauseAt ); else setPaused( false ); }
$( 'p-settings' ).onclick = () => pauseView( 'settings' );
$( 'p-sound' ).onclick = () => pauseView( 'sound' );
$( 'p-ctl' ).onclick = () => pauseView( 'ctl' );
// the controls page (src/ctlui.js) in Seaded > Kontroller and the pause menu's "Kontroller"; F1 opens the one that fits
ctlUI.mount( $( 'ctlpage' ) );
ctlUI.mount( $( 'pctlpage' ) );
ctlUI.setRefocus( el => focusOn( el ) );
function openControls() {

	if ( photo || shopCard.open ) return;
	if ( mapOpen ) closeMap();
	if ( started && ! inMenu ) { if ( ! paused ) setPaused( true ); if ( paused && ! ( hub && hub.open ) ) pauseView( 'ctl' ); return; }
	if ( inMenu ) showView( 'settings', { tab: 'ctrl' } );

}
$( 'p-back' ).onclick = () => pauseBack();
$( 'p-resume' ).onclick = () => setPaused( false );
$( 'p-reset' ).onclick = () => { setPaused( false ); resetCar(); achEv( 'reset' ); };
$( 'p-menu' ).onclick = () => { setPaused( false ); openMenu(); };
$( 'p-garage' ).onclick = () => { setPaused( false ); game.stop(); openGarageFromDrive(); };
$( 'p-stop' ).onclick = () => { if ( ! game.run && career.onOrder ) { setPaused( false ); career.dropOrder(); return; } if ( game.run && game.run.type === 'fb' && game.run.state === 'run' ) { setPaused( false ); game.endFootball( 'stop' ); return; } if ( game.run && game.run.type === 'drift' && game.run.state === 'run' ) { setPaused( false ); game.endDrift( 'stop' ); return; } const o = circuitResult( game.run ); game.stop(); setPaused( false ); if ( o ) openResults( o ); else toast( t( 'Live linn' ) ); };

// ---------- results: after a sprint's finish line, or when a circuit session is ended from the pause menu ----------
// The screen holds the game like the pause menu does (paused = true) and has its own focus list (navRoot).
function circuitResult( r ) {

	if ( ! r || r.type !== 'circuit' || ! r.laps.length ) return null;
	const best = Math.min( ...r.laps ), idx = r.idx, rev = r.rev;
	return { kind: 'circuit', gym: !! r.T.gym, id: r.T.id, name: t( game.data.tracks[ idx ].name ) + ( rev ? ' | ' + t( 'tagurpidi' ) : '' ), t: best, prev: r.pb0, isBest: r.pb0 === null || best < r.pb0, laps: r.laps.length, lapList: r.laps.slice(), cones: r.cones || 0, falls: r.T.tower ? r.falls || 0 : undefined, car: vehicle.spec.id, again: () => game.startCircuit( idx, rev ) };

}

const life = Object.assign( { km: 0, races: 0, ms: 0 }, store.get( 'life', {} ) || {}, { dirty: 0 } );
function saveLife() { life.dirty = 0; store.set( 'life', { km: life.km, races: life.races, ms: life.ms } ); }
addEventListener( 'pagehide', saveLife );
function openResults( o ) {
	life.races ++; saveLife();

	if ( ! started || inMenu || ( hub && hub.open ) ) return;
	if ( paused ) setPaused( false );
	paused = true; keys.clear(); rumbleStop();
	if ( document.pointerLockElement ) document.exitPointerLock();
	track( 'results', o.id, o.car, o.t );
	document.body.classList.add( 'rs-open' );
	hub.show( o );
	focusOn( $( 'rs-again' ) );

}

function closeResults() { document.body.classList.remove( 'rs-open' ); hub.close(); paused = false; last = performance.now(); }
function resultsEnd() { closeResults(); game.stop(); toast( t( 'Live linn' ) ); }
$( 'rs-again' ).onclick = () => { const again = hub.again; closeResults(); skids.lift(); pendingPlace = null; again && again(); };
$( 'rs-races' ).onclick = () => { closeResults(); game.stop(); openMenu(); showView( 'modes' ); };
$( 'rs-garage' ).onclick = () => { closeResults(); game.stop(); openGarageFromDrive(); };
$( 'rs-free' ).onclick = resultsEnd;
$( 'p-restart' ).onclick = () => { pendingPlace = null; setPaused( false ); skids.lift(); game.restart(); };
$( 'pbtn' ).onclick = () => { setPaused( ! paused ); $( 'pbtn' ).blur(); }; // touch screens only: with a keyboard ESC pauses

// ---------- main menu: the car parked in the city. Drive, Races, Leaderboards, Garage, Settings ----------
let menuView = 'home', menuAng = 0.6, stTab = 'drive';
const VIEWS = [ 'home', 'modes', 'garage', 'career', 'boards', 'settings', 'emblem', 'streak' ];
const SECTIONS = [ 'home', 'garage', 'career', 'boards' ]; // LB / RB and Q / E walk these; settings is the gear
const SCREEN = { home: 'home', modes: 'v-modes', boards: 'v-boards', garage: 'v-garage', career: 'v-career', settings: 'v-settings', emblem: 'v-emblem', streak: 'v-streak' };
const setStTab = initTabs( $( 'st-tabs' ), { drive: $( 'st-drive' ), sound: $( 'st-sound' ), gfx: $( 'st-gfx' ), acct: $( 'st-acct' ), ctrl: $( 'st-ctrl' ) }, id => { stTab = id; document.body.classList.toggle( 'st-drive', id === 'drive' ); document.body.classList.toggle( 'st-ctrl', id === 'ctrl' ); } );
setStTab( 'drive' );
// Back (B, ESC, the arrow) returns to the screen a tile, a card or the player chip brought you from (viewStack);
// picking a section in the top bar starts afresh.
const viewStack = [];
// ---------- Menu v4: the races as pages (Martin, 14 Dec 2026: "the same as the clickable prototype") ----------
// Sõida (home) > Võistlused: the disciplines as slanted picture panels (pick) > a discipline's page (mode): a picture band
// with its name and three points, the events on the left, the chosen one's board and Alusta on the right > a circuit's own
// page (event): its frame and map line big on the left, the description, direction, ghost, board and Alusta on the right.
// Ringrajad's page is the GT5-style grid of cards with an info bar; Polt and Kaardipatrull keep their own landing content.
// Vaba sõit and Live linn are pages too: the start places, then Sõida. The old detail pane (#ev-detail) and its logic
// (openIntro / showDetail / in-go) do the work on every page; this only lays the pages out.
const RACE = {
	circuit: { img: 'k/circuit', name: 'Ringrajad' }, sprint: { img: 'k/sprint', name: 'Sprint' }, drift: { img: 'k/drift', name: 'Drift' },
	gym: { img: 'k/gym', name: 'Vigursõit' }, jump: { img: 'k/jump', name: 'Hüpped' }, find: { img: 'k/find', name: 'Avastused' }, fb: { img: 'k/fb', name: 'Jalgpall' },
	drag: { img: 'k/drag', name: 'Kiirendus' },
	drone: { img: 'k/drone', name: 'Droon' },
	off: { img: 'k/off', name: 'Maastik' }, // the 4x4 trails (src/offroad.js)
	resc: { img: 'k/resc', name: 'Väljakutsed' }, // the fire engine and the ambulance (src/rescue.js)
	polt: { img: 'k/polt', name: 'Polt', pts: [ 'Vii toit kliendile kuumalt', 'Iga tellimus saab 1 kuni 5 tärni', 'Vahetus lõpeb, kui ise tahad' ] },
	patrol: { img: 'k/patrol', name: 'Kaardipatrull', pts: [ 'Leia kaardilt vead', 'Märgi need pausimenüüst', 'Iga parandatud viga annab XP-d' ] },
	free: { img: 'k/free', name: 'Vaba sõit', pts: [ 'Kogu Tallinn, ühtegi eesmärki', 'Valgussambad linnas alustavad võistlusi', 'Iga kilomeeter annab XP-d' ] },
	live: { img: 'k/live', name: 'Live linn', pts: [ 'Teised sõitjad samas Tallinnas', 'Võistlused töötavad nagu tavaliselt', 'Sinu embleem on auto ustel' ] },
	// the benchmark (src/bench.js, 15 Dec 2026): one fixed drive, the device's frame rate, the board of devices
	bench: { img: 'k/sprint', name: 'Jõudlustest', pts: [ 'Sama sõit igas seadmes: läbi linna või Sõpruse pst', 'Mõõdab keskmist FPS-i ja 1% low näitu', 'Tulemus läheb seadmete edetabelisse' ] },
};
// Laitse's two tracks are under Ringrajad; Avastused (from Karjäär's tiles), Kaardipatrull (B / the pause menu marks a fault)
// and the benchmark (?bench=1) have no panel here (Martin, 20 Dec 2026)
const RACE_PICK = [ 'circuit', 'sprint', 'drag', 'drift', 'gym', 'off', 'jump', 'fb', 'drone', 'resc', 'polt' ];
// the benchmark is Martin's own tool for now (15 Dec 2026: "only I see it, no other user"): its page and link exist
// only for an account in the worker's ROBOT_USERS (`devRobot`, set by devCheck), and on localhost for the test tools
const benchOpen = () => !! devRobot || location.hostname === '127.0.0.1' || location.hostname === 'localhost';
const racePts = cat => ( RACE[ cat ].pts || t( ( MODE_PAGE[ cat ] || { pts: '' } ).pts ).split( '\n' ).slice( 0, 3 ) ).map( x => t( x ) );
const raceSub = cat => { const b = document.querySelector( `#ev-tabs [data-t="${cat}"] small` ); return b ? b.textContent : ''; };
let racePage = 'pick', rpOn = 0;
function raceCrumb() {

	const c = $( 'rcrumb' ); c.innerHTML = '';
	const add = ( txt, fn ) => { if ( c.children.length ) c.append( mkEl( 'span', 'sep', '/' ) ); const e = mkEl( fn ? 'button' : 'span', fn ? 'nav' : 'cur', txt ); if ( fn ) e.onclick = fn; c.append( e ); };
	add( t( 'Sõida' ), () => showView( 'home' ) );
	if ( racePage !== 'pick' && ! RACE_PICK.includes( evCat ) ) { add( t( RACE[ evCat ].name ) ); return; }
	add( t( 'Võistlused' ), racePage === 'pick' ? null : () => setRacePage( 'pick' ) );
	if ( racePage === 'pick' ) return;
	add( t( RACE[ evCat ] ? RACE[ evCat ].name : evCat ), racePage === 'event' ? () => raceBack() : null );
	if ( racePage === 'event' && intro ) add( intro.title );

}
function setRacePage( p ) {

	racePage = p;
	const v = $( 'v-modes' ); v.dataset.page = p; v.dataset.cat = evCat;
	document.body.classList.remove( 'detail-open' );
	if ( p === 'pick' ) buildRacePick();
	if ( p === 'mode' ) paintRaceHero();
	if ( p === 'event' ) paintRaceEvent();
	raceCrumb();
	if ( p === 'pick' ) focusOn( $( 'rp-row' ).children[ rpOn ] || $( 'rp-row' ).firstChild );

}
function raceBack() {

	if ( racePage === 'event' ) { setRacePage( 'mode' ); focusOn( $( 'ev-list' ).querySelector( '[aria-pressed=true]' ) ); return; }
	if ( evCat === 'free' || evCat === 'live' ) { showView( 'home' ); return; }
	if ( ! RACE_PICK.includes( evCat ) ) { const v = viewStack.pop(); showView( v && v !== 'modes' ? v : 'home', { back: true } ); return; } // no panel of its own: back where it was opened from
	setRacePage( 'pick' );

}
function openRaceMode( cat, focus ) {

	if ( ! game.data ) return;
	if ( cat === 'free' ) cat = 'live'; // one city, always online (Martin, 15 Dec 2026): Vaba sõit is Live linn
	if ( cat === 'live' ) liveCount();
	if ( cat === 'bench' && ! benchOpen() ) cat = 'circuit';
	evCat = cat; if ( RACE_PICK.includes( cat ) ) store.set( 'evcat', cat );
	if ( cat === 'bench' && ! String( evKey ).startsWith( 'bench:' ) ) evKey = 'bench:c' + S.detail;
	$( 'v-modes' ).dataset.cat = cat;
	buildModeList( focus );
	setRacePage( 'mode' );
	if ( focus ) focusOn( $( 'ev-list' ).querySelector( '[aria-pressed=true]' ) || $( 'ev-list' ).querySelector( '.nav' ) || $( 'in-go' ) );

}
function buildRacePick() {

	if ( ! game.data ) return;
	buildEvTabs(); // the counts the panels show come from the discipline tiles (kept, hidden)
	const row = $( 'rp-row' ), PICK = RACE_PICK; row.innerHTML = '';
	PICK.forEach( ( cat, i ) => {

		const b = mkEl( 'button', 'hp nav' ); b.dataset.c = cat;
		b.innerHTML = '<span class="hp-img"></span><span class="hp-bar"><b></b><small></small></span>';
		b.querySelector( '.hp-img' ).style.backgroundImage = `url(${menuImg( RACE[ cat ].img )})`;
		b.querySelector( 'b' ).textContent = t( RACE[ cat ].name ); b.querySelector( 'small' ).textContent = raceSub( cat );
		const on = () => { rpOn = i; for ( const x of row.children ) x.classList.toggle( 'on', x === b ); paintPickInfo( cat ); };
		b._on = on; b.addEventListener( 'mouseenter', () => { if ( ! navOn ) on(); } ); b.addEventListener( 'focus', on );
		let had = false; new MutationObserver( () => { const f = b.classList.contains( 'focus' ); if ( f && ! had ) on(); had = f; } ).observe( b, { attributes: true, attributeFilter: [ 'class' ] } );
		b.onclick = () => openRaceMode( cat, true );
		row.append( b );

	} );
	rpOn = Math.max( 0, Math.min( rpOn, PICK.length - 1 ) );
	row.children[ rpOn ].classList.add( 'on' ); paintPickInfo( PICK[ rpOn ] );

}
function paintPickInfo( cat ) {

	const el = $( 'rp-info' ); el.innerHTML = '';
	el.append( mkEl( 'b', '', t( RACE[ cat ].name ) ) );
	for ( const x of racePts( cat ) ) el.append( mkEl( 'span', '', x ) );

}
function paintRaceHero() {

	const h = $( 'rhero' ), cat = evCat, R = RACE[ cat ];
	h.innerHTML = '';
	if ( ! R ) return;
	h.style.backgroundImage = `url(${menuImg( R.img )})`;
	const box = mkEl( 'div', 'rh-txt' ), sub = raceSub( cat );
	box.append( mkEl( 'span', 'rh-chip', t( R.name ) + ( sub ? ' | ' + sub : '' ) ) );
	const h2 = mkEl( 'h2' ); if ( cat === 'polt' ) h2.innerHTML = '<span class="polt">p<i></i>lt</span> <small>' + t( 'Keerame kohale.' ) + '</small>'; else h2.textContent = t( R.name );
	box.append( h2 );
	const ul = mkEl( 'div', 'rh-pts' ); for ( const x of racePts( cat ) ) ul.append( mkEl( 'span', '', x ) );
	box.append( ul );
	h.append( box );

}
// Ringrajad's info bar: the card under the pointer or the focus
function raceInfo( it ) {

	const el = $( 'rinfo' ); el.innerHTML = '';
	el.append( mkEl( 'b', '', it.title ) );
	for ( const x of String( it.sub || '' ).split( ' | ' ) ) el.append( mkEl( 'span', '', x ) );
	el.append( mkEl( 'i', 'sp' ) );
	const me = mkEl( 'span', 'best' ); me.append( mkEl( 'small', '', t( 'Sinu parim' ) + ' ' ), document.createTextNode( it.right || '-:--' ) ); el.append( me );

}
// a circuit's page: its frame from the start and its map line big, the title and numbers on it
function paintRaceEvent() {

	const el = $( 'evpic' ), o = intro;
	el.innerHTML = '';
	if ( ! o ) return;
	const id = String( o.board || '' ).replace( /\.r$/, '' ), pid = evImgId( id );
	el.style.backgroundImage = `url(${EV_IMG.has( pid ) ? '/menu/t/' + pid + '.webp' : menuImg( ( RACE[ evCat ] || RACE.circuit ).img )})`;
	const T = game.data && game.data.tracks.find( x => x.id === id );
	if ( T ) { const m = mkEl( 'div', 'ep-map' ); m.innerHTML = pathThumb( T.pts ); el.append( m ); }
	const box = mkEl( 'div', 'ep-txt' );
	box.append( mkEl( 'span', 'rh-chip', o.kind ), mkEl( 'h2', '', o.title ) );
	const st = mkEl( 'div', 'ep-stats' );
	for ( const [ v, l ] of o.stats || [] ) { const d = mkEl( 'div' ); d.append( mkEl( 'b', '', v ), mkEl( 'small', '', l ) ); st.append( d ); }
	box.append( st ); el.append( box );
	// the car you go with, one click from the garage
	let car = $( 'in-car' );
	if ( ! car ) { car = mkEl( 'button', 'nav evcar' ); car.id = 'in-car'; car.onclick = () => showView( 'garage', { push: true } ); $( 'ev-detail' ).querySelector( '.dact' ).prepend( car ); }
	car.innerHTML = ''; car.append( mkEl( 'small', '', t( 'Auto' ) ), mkEl( 'b', '', specOf( S.car ).name + ' ›' ) );

}

// ---------- Sign-in, asked first (menu v4, 14 Dec 2026) ----------
// A guest's "Logi sisse" opens a short card before the account form: why an account helps, Google first, e-mail, or stay a guest.
// After a sign-in the same card says hello and that this device's progress went to the account (XP adds up, records and the
// emblem sync on their own: xp.js, syncRecords, emblemSync), and which name the others see.
const G_MARK = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>';
let saPrev = null;
function closeSignAsk() { const el = $( 'signask' ); if ( el.hidden ) return; el.hidden = true; el.innerHTML = ''; if ( saPrev && saPrev.isConnected ) focusOn( saPrev ); }
function openSignAsk( mode = 'ask' ) {

	const el = $( 'signask' );
	if ( mode === 'ask' && account.user ) return showView( 'settings', { tab: 'acct', push: true } );
	if ( ! inMenu ) { if ( started && ! paused ) setPaused( true ); }
	saPrev = document.querySelector( '.nav.focus' );
	el.innerHTML = '';
	const card = mkEl( 'div', 'sa-card' ), btns = mkEl( 'div', 'sa-acts' );
	const btn = ( txt, cls, fn ) => { const b = mkEl( 'button', 'nav ' + cls ); b.type = 'button'; b.textContent = txt; b.onclick = fn; btns.append( b ); return b; };
	const pts = L => { const ul = mkEl( 'ul', 'sa-pts' ); for ( const x of L ) ul.append( mkEl( 'li', '', x ) ); return ul; };
	if ( mode === 'welcome' ) {

		const lab = mkEl( 'span', 'ui-label sa-ok', t( 'Sisse logitud' ) ), h = mkEl( 'h3', '', t( 'Tere' ) + ', ' + ( account.user || '' ) ); h.id = 'sa-h';
		card.append( lab, h, pts( [ t( 'Selle seadme XP, rekordid ja autod on nüüd sinu kontol. Midagi ei kadunud.' ), t( 'Teised näevad edetabelites sinu nime ja embleemi. E-posti ei näe keegi.' ), t( 'Logi samamoodi sisse ka teises seadmes: edenemine liitub.' ) ] ) );
		btn( t( 'Valmis' ), 'ui-btn primary', closeSignAsk );
		btn( t( 'Muuda embleemi' ), 'ui-btn', () => { closeSignAsk(); if ( ! inMenu ) openMenu(); showView( 'emblem', { push: true } ); } );

	} else {

		const lab = mkEl( 'span', 'ui-label', t( 'Konto' ) ), h = mkEl( 'h3', '', t( 'Salvesta oma sõidud' ) ); h.id = 'sa-h';
		card.append( lab, h, pts( [ t( 'XP, autod ja rekordid kõigis seadmetes' ), t( 'Sinu nimi ja embleem edetabelites' ), t( 'Teised näevad sind Live linnas ja kummitusena' ) ] ) );
		if ( acGoogle ) { const g = btn( t( 'Jätka Google\'iga' ), 'sa-google', () => { closeSignAsk(); $( 'ac-google' ).click(); } ); g.insertAdjacentHTML( 'afterbegin', G_MARK ); }
		btn( t( 'Logi sisse e-postiga' ), 'ui-btn' + ( acGoogle ? '' : ' primary' ), () => { closeSignAsk(); if ( ! inMenu ) openMenu(); showView( 'settings', { tab: 'acct', push: true } ); setAcMode( 'in', 'ac-mail' ); } );
		btn( t( 'Mängi külalisena' ), 'ui-btn sa-guest', closeSignAsk );
		const note = mkEl( 'p', 'sa-note' );
		note.append( t( 'Külalisena jääb edenemine sellesse brauserisse. Google\'ist saame ainult e-posti aadressi, parooli me ei näe.' ) + ' ' );
		const a = mkEl( 'a', '', t( 'Privaatsus' ) ); a.href = '/privacy.html'; a.target = '_blank'; a.rel = 'noopener'; note.append( a );
		card.append( btns, note );

	}

	if ( mode === 'welcome' ) card.append( btns );
	el.append( card );
	el.hidden = false;
	el.onclick = e => { if ( e.target === el ) closeSignAsk(); };
	focusOn( btns.querySelector( 'button' ) );

}
// the classes explained (Martin, 20 Dec 2026): the "?" beside the badge in the garage. The same card as the sign-in's.
function openPiInfo() {

	const el = $( 'signask' ), id = viewId(), now = piClass( stockPi( id ) );
	saPrev = document.querySelector( '.nav.focus' ) || $( 'ci-pi-q' );
	el.innerHTML = '';
	const card = mkEl( 'div', 'sa-card pi-card' ), h = mkEl( 'h3', '', t( 'Autoklassid' ) ), list = mkEl( 'div', 'pi-list' ), ul = mkEl( 'ul', 'sa-pts' ), acts = mkEl( 'div', 'sa-acts' ); h.id = 'sa-h';
	for ( const [ l, lo ] of [ ...PI_CLASSES ].reverse() ) {

		const hi = classRange( l )[ 1 ], row = mkEl( 'div', 'pi-row' + ( l === now ? ' on' : '' ) ), b = mkEl( 'span', 'pi pi-' + l ); b.append( mkEl( 'strong', '', l ) );
		const cars = CAR_SPECS.filter( c => ! isHidden( c.id ) && piClass( stockPi( c.id ) ) === l ).sort( ( x, y ) => stockPi( y.id ) - stockPi( x.id ) );
		row.append( b, mkEl( 'b', '', hi === Infinity ? t( '%a ja üle' ).replace( '%a', lo ) : ! lo ? t( 'alla %b' ).replace( '%b', hi ) : `${lo}-${hi - 1}` ), mkEl( 'span', 'cars', cars.map( c => c.name.replace( / \(.*\)$/, '' ) ).join( ', ' ) ) );
		list.append( row );

	}

	for ( const x of [ 'Number näitab, kui kiire auto on: suurem on kiirem', 'Iga auto sõidab samal proovirajal, number tuleb ringiajast', 'Loevad kiirendus, tippkiirus, kurvihaare ja pidurid', 'Nitro ja veljed numbrit ei muuda' ] ) ul.append( mkEl( 'li', '', t( x ) ) );
	const ok = mkEl( 'button', 'nav ui-btn primary', t( 'Selge' ) ); ok.type = 'button'; ok.onclick = closeSignAsk; acts.append( ok );
	card.append( h, list, ul, acts ); el.append( card );
	el.hidden = false;
	el.onclick = e => { if ( e.target === el ) closeSignAsk(); };
	focusOn( ok );

}
$( 'ci-pi-q' ).onclick = openPiInfo;
addEventListener( 'keydown', e => { if ( e.key === 'Escape' && benchRes && ! benchRes.hidden ) { e.preventDefault(); e.stopImmediatePropagation(); benchClose(); } }, true );
addEventListener( 'keydown', e => { if ( ( e.key === 'Escape' || e.key === 'Backspace' ) && ! $( 'signask' ).hidden ) { e.preventDefault(); e.stopImmediatePropagation(); closeSignAsk(); } }, true );

// ---------- Menu v4 (14 Dec 2026): picture panels ----------
// Martin's references: slanted panels with a frame from the game, the focused one in colour with a yellow name bar, the rest grey.
// The frames are public/menu/*.webp (live game shots, stylised); Polt uses its own picture.
// v4 media (14 Dec 2026): one frame per mode shot in the game itself (srv shoot.py: photo mode, top tier, the real cars and
// places; Martin: the cars must be exactly the game's, no AI art), public/menu/k/<mode>.webp. The old stylised frames stay in public/menu
const DISC_IMG = { bench: 'k/sprint', free: 'k/free', circuit: 'k/circuit', sprint: 'k/sprint', drift: 'k/drift', gym: 'k/gym', jump: 'k/jump', fb: 'k/fb', drag: 'k/drag', drone: 'k/drone', off: 'k/off', resc: 'k/resc', rescue: 'k/resc', fire: 'k/resc', med: 'k/resc-m', find: 'k/find', polt: 'k/polt', patrol: 'k/patrol', live: 'k/live' };
// frames shot at each event's start (public/menu/t/<board id>.webp, srv capture: 40 m down the track from gate 0, stylised)
const EV_IMG = new Set( [ 'drag.rocca', 'off.vanaka', 'fb.alecoq', 'jaanimae', 'jump.nomme', 'jump.tll', 'kloostrimetsa4', 'laitse-ring', 'laitse-rx', 'linnaring2006', 'linnaring2007', 'oismae-kart', 'sprint.0', 'sprint.2', 'sprint.3', 'sprint.4', 'sprint.5', 'sprint.6', 'sprint.7', 'sprint.8', 'tabasalu', 'tondiringid2', 'vigur-bussipark', 'vigur-bussipark2', 'vigur-harku', 'vigur-kopli', 'vigur-kristiine2', 'vigur-laitse', 'vigur-manniku', 'vigur-sadam', 'vigur-terminal', 'vigur-terminal2', 'vigur-tll', 'vigur-tll2', 'vigur-trepijooks', 'vasalemma', 'zone.dz.harku', 'zone.dz.kopli', 'zone.dz.kurna', 'zone.dz.lennusadam', 'zone.dz.lillekula', 'zone.dz.oismae', 'zone.dz.parnu', 'zone.dz.rocca', 'zone.dz.t1', 'zone.dz.tondi', 'zone.dz.ulemiste', 'zone.dz.vanasadam' ] );
const menuImg = k => k.startsWith( '/' ) ? k : '/menu/' + k + '.webp';
// boards that share a frame: the runway kickers' three boards, every Harku ramp the stunt park's
const evImgId = id => id.startsWith( 'drag.rocca' ) ? 'drag.rocca' : id === OFF_MOTO ? OFF_BOARD : /^jump\.(dist|air|h)$/.test( id ) ? 'jump.tll' : id.startsWith( 'jump.harku.' ) ? 'zone.dz.harku' : id;
const eventPic = ( id, kind ) => { id = evImgId( String( id || '' ).replace( /\.r$/, '' ) ); return EV_IMG.has( id ) ? '/menu/t/' + id + '.webp' : menuImg( DISC_IMG[ kind ] || DISC_IMG.circuit ); };
function discImages( tabs ) {

	for ( const b of tabs.children ) { const k = b.dataset.t || 'free', im = b.querySelector( '.dimg' ); if ( im && DISC_IMG[ k ] ) im.style.backgroundImage = `url(${menuImg( DISC_IMG[ k ] )})`; }

}
const HOME_PANELS = [
	// Vaba sõit and Live linn were the same drive, offline and online (Martin, 15 Dec 2026: keep only the online one)
	{ id: 'live', img: 'k/live', name: 'Live linn', badge: 'LIVE', go: () => showView( 'modes', { push: true, race: 'live' } ) },
	{ id: 'modes', img: 'k/modes', name: 'Võistlused', go: () => showView( 'modes', { push: true } ) },
	{ id: 'polt', img: 'k/polt', name: 'Polt', go: () => showView( 'modes', { push: true, race: 'polt' } ) },
];
let homeOn = 0;
function buildHomePanels() {

	const box = $( 'hpanels' );
	if ( ! box || box.children.length ) return;
	HOME_PANELS.forEach( ( P, i ) => {

		const b = document.createElement( 'button' );
		b.className = 'hp nav'; b.dataset.p = P.id;
		b.innerHTML = `<span class="hp-img"></span><span class="hp-bar"><b></b><small></small></span>${P.badge ? '<em></em>' : ''}`;
		b.querySelector( '.hp-img' ).style.backgroundImage = `url(${menuImg( P.img )})`;
		b.querySelector( 'b' ).textContent = t( P.name );
		if ( P.badge ) b.querySelector( 'em' ).textContent = P.badge;
		const on = () => { homeOn = i; for ( const x of box.children ) x.classList.toggle( 'on', x === b ); };
		b._on = on; b.addEventListener( 'mouseenter', () => { if ( ! navOn ) on(); } ); b.addEventListener( 'focus', on );
		// the pad's focus box marks an item with .focus: follow it when it arrives (not on our own .on changes)
		let had = false;
		new MutationObserver( () => { const f = b.classList.contains( 'focus' ); if ( f && ! had ) on(); had = f; } ).observe( b, { attributes: true, attributeFilter: [ 'class' ] } );
		b.onclick = P.go;
		box.append( b );

	} );
	box.children[ homeOn ].classList.add( 'on' );

}
function paintHomePanels() {

	buildHomePanels();
	const box = $( 'hpanels' );
	if ( ! box ) return;
	let I = {}; try { I = career.poltInfo(); } catch { /* before the career exists */ }
	const on = $( 'hub-online' ), sub = {
		free: $( 'go-sub' ).textContent || t( 'Kogu linn on sinu' ),
		modes: t( 'Ringrajad | Sprint | Drift | Vigursõit | Hüpped' ),
		live: [ $( 'go-sub' ).textContent, on && ! on.hidden && $( 'hub-online-t' ).textContent ? $( 'hub-online-t' ).textContent : t( 'Teised sõitjad samas Tallinnas' ) ].filter( Boolean ).join( ' | ' ),
		polt: I.rated ? `${I.level} | ${I.rate.toFixed( 1 ).replace( '.', ',' )} ★` : t( 'Kulleri vahetus: vii toit kohale' ),
	};
	for ( const b of box.children ) b.querySelector( 'small' ).textContent = sub[ b.dataset.p ] || '';

}

// the pages with the turntable: the garage and the daily streak
function onTable() { return menuView === 'garage' || menuView === 'streak'; }
function showView( v, o = {} ) {

	if ( menuView === 'streak' && v !== 'streak' ) { gview = null; gwPeek = null; glPeek = null; streak.done(); if ( showCar && showCar.id === S.car ) { fitWheels( showCar ); fitLook( showCar ); } } // what was only looked at comes off
	if ( v !== 'garage' && v !== 'streak' ) syncCar();
	{ const a = SECTIONS.indexOf( menuView ), z = SECTIONS.indexOf( v ); document.body.dataset.dir = a < 0 || z < 0 || a === z ? 'up' : z > a ? 'r' : 'l'; }
	if ( o.push && menuView !== v ) { viewStack.push( menuView ); if ( viewStack.length > 8 ) viewStack.shift(); }
	else if ( ! o.back ) viewStack.length = 0;
	menuView = v;
	const b = document.body;
	b.classList.toggle( 'sub', v !== 'home' );
	b.classList.remove( 'detail-open' );
	for ( const n of VIEWS ) { b.classList.toggle( 'view-' + n, v === n ); $( SCREEN[ n ] ).classList.toggle( 'on', v === n ); }
	if ( v !== 'settings' ) b.classList.remove( 'st-drive', 'st-ctrl' );
	for ( const tb of document.querySelectorAll( '#tabs [data-view]' ) ) tb.setAttribute( 'aria-selected', tb.dataset.view === v || ( ( v === 'modes' || v === 'streak' ) && tb.dataset.view === 'home' ) ); // v4: Sõida is home and the races under it
	if ( v !== 'modes' ) intro = null;
	if ( v === 'modes' ) { if ( o.race ) openRaceMode( o.race, true ); else setRacePage( 'pick' ); }
	if ( v === 'boards' ) buildBoards();
	if ( v === 'home' ) paintHomePanels();
	if ( v === 'home' && hub ) hub.home();
	if ( v === 'home' && streak ) { streak.strip( $( 'hub-streak' ) ); streak.check(); }
	if ( v === 'career' && hub ) setCareerTab( o.tab || 'main' );
	if ( v === 'emblem' ) emblemEd.open();
	if ( v === 'streak' ) streak.enter();
	if ( v !== 'garage' ) garageFromDrive = false;
	if ( v === 'garage' ) { showIdle = 99; sortGarage(); refreshUI(); warmGarage(); }
	if ( v === 'settings' ) { setStTab( o.tab || stTab ); placeWidgets(); } // the rev counter is on screen here as a preview
	refreshUI();
	if ( v !== 'modes' ) focusContent();
	placePill();

}

// the yellow pill under the active section slides from tab to tab (v2 menu)
function placePill() {

	const nav = $( 'tabs' ); let p = $( 'tabpill' );
	if ( ! p ) { p = document.createElement( 'span' ); p.id = 'tabpill'; p.setAttribute( 'aria-hidden', 'true' ); nav.prepend( p ); }
	const sel = nav.querySelector( '[aria-selected=true]' );
	if ( ! sel || ! sel.offsetWidth ) { p.style.opacity = 0; return; }
	p.style.opacity = 1;
	p.style.width = sel.offsetWidth + 'px'; p.style.height = sel.offsetHeight + 'px';
	p.style.transform = `translate(${sel.offsetLeft}px,${sel.offsetTop}px)`;
	if ( nav.scrollWidth > nav.clientWidth ) nav.scrollLeft = Math.max( 0, sel.offsetLeft - ( nav.clientWidth - sel.offsetWidth ) / 2 ); // phones: the active section in view

}
addEventListener( 'resize', () => requestAnimationFrame( placePill ) );

function openMenu() {

	nitroOff();
	keepSpot();
	inMenu = true;
	$( 'menu' ).style.display = 'block';
	$( 'hud' ).style.display = 'none';
	$( 'touch' ).style.display = 'none';
	showView( 'home' );

}

for ( const b of document.querySelectorAll( '[data-view]' ) ) b.onclick = () => showView( b.dataset.view, b.closest( '#tabs' ) ? {} : { push: true } );
// LB / RB, Q / E: the next section of the main menu
function cycleSection( d ) {

	const i = SECTIONS.indexOf( menuView );
	showView( SECTIONS[ i < 0 ? ( d > 0 ? 0 : SECTIONS.length - 1 ) : ( i + d + SECTIONS.length ) % SECTIONS.length ] );

}

// from a tile or a career card: the garage with that car on the turntable (an open car becomes the one you drive)
function peekCar( id ) { showView( 'garage', { push: true } ); garagePick( id ); focusOn( document.querySelector( '.gcard[aria-pressed=true]' ) ); }
// from a tile: the races screen with that event chosen
function openEvent( cat, i ) { if ( cat === 'circuit' && game.data && game.data.tracks[ i ] && game.data.tracks[ i ].gym ) { evCat = 'gym'; store.set( 'evcat', 'gym' ); evKey = 'circuit:' + i; return showView( 'modes', { push: true, race: 'gym' } ); } evCat = cat; store.set( 'evcat', cat ); evKey = cat + ':' + i; showView( 'modes', { push: true, race: cat } ); }

$( 'u-sound' ).onclick = () => showView( 'settings', { tab: 'sound' } );
$( 'u-acct' ).onclick = () => account.user ? showView( 'settings', { tab: 'acct' } ) : openSignAsk();
// back: a detail page on a phone closes, a player goes back to its board, anything else to the main menu
function menuBack() {

	if ( menuView === 'garage' && garageFromDrive ) { resumeDrive(); return; } // opened from a drive: Back is back on the street
	if ( menuView === 'boards' && lbSub && lbSub.player && lbPrev ) { lbPrev(); return; }
	if ( document.body.classList.contains( 'detail-open' ) ) { closeDetail(); return; }
	if ( menuView === 'modes' && racePage !== 'pick' ) { raceBack(); return; }
	if ( viewStack.length ) showView( viewStack.pop(), { back: true } ); else if ( menuView !== 'home' ) showView( 'home' );

}

$( 'm-back' ).onclick = menuBack;
$( 'g-color' ).oninput = e => { setPaint( e.target.value ); refreshUI(); };
$( 'g-plate' ).onchange = e => {

	const t = e.target.value.toUpperCase().replace( /[^A-Z0-9 ]/g, '' ).trim();
	try { if ( t ) localStorage.setItem( 'tsoit2.plate.' + S.car, t ); else localStorage.removeItem( 'tsoit2.plate.' + S.car ); } catch { /* private mode */ }
	makeCar( S.car ); makeShowCar();

};
$( 'g-plate' ).onkeydown = fieldKey;

// ---------- races: the kinds on top, the events in a list, the chosen one with its map, stats and board on the right ----------
const introMap = new TileMap( $( 'introc' ), { labels: true, rotate: false } );
const EN_ = ( x, z ) => { const p = worldToEN( x, z ); return [ p.E, p.N ]; };
const mk = ( x, z, color, label, r, pulse ) => { const [ E, N ] = EN_( x, z ); return { E, N, color, label, r, pulse }; };

// small drawings for the list: the shape of the circuit, the line of the sprint, a drift ring, a ramp ...
const SVG = inner => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = {
	zone: SVG( '<circle cx="24" cy="24" r="16" stroke-dasharray="4 3.5"/><path d="M13 32Q22 10 36 28"/><path d="M33 22l3 6-6 1"/>' ),
	jump: SVG( '<path d="M5 38H22L40 22"/><path d="M26 15Q36 6 44 16" stroke-dasharray="3 3.5"/><path d="M41 12l3 4-5 1"/>' ),
	cam: SVG( '<rect x="6" y="15" width="26" height="18" rx="2.5"/><circle cx="19" cy="24" r="4.5"/><path d="M32 21l10-5v16l-10-5"/>' ),
	view: SVG( '<path d="M24 43C12 29 11 14 24 7c13 7 12 22 0 36z"/><circle cx="24" cy="21" r="5"/>' ),
	token: SVG( '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M37.4 31.0L35.6 31.2L35.0 31.4L34.5 31.4L34.4 31.5L33.9 31.5L33.9 31.6L32.9 31.6L32.8 31.7L32.3 31.7L32.2 31.8L31.2 31.9L31.1 32.0L30.6 32.0L30.1 32.1L29.0 32.2L28.4 32.4L27.3 32.5L26.8 32.6L25.7 32.7L25.1 32.9L24.0 33.0L23.5 33.1L22.4 33.2L22.3 33.3L21.3 33.4L20.7 33.5L19.1 33.7L19.0 33.8L18.0 33.9L17.9 34.0L16.9 34.0L16.9 34.1L16.4 34.1L16.3 34.2L15.3 34.3L14.7 34.5L13.1 34.6L12.5 34.8L12.0 34.8L11.8 34.9L12.9 36.5L14.0 37.6L15.5 38.7L16.7 39.5L18.1 40.4L21.2 41.9L21.4 41.9L22.0 42.3L22.1 42.3L23.8 43.0L24.2 43.0L26.4 42.0L26.6 42.0L29.9 40.4L32.8 38.5L33.9 37.6L35.2 36.4L36.2 35.0L36.8 33.8L37.1 32.9L37.3 31.9L37.3 31.6L37.4 31.5ZM37.5 26.6L36.5 25.9L34.9 25.1L33.3 24.6L32.9 24.6L32.5 24.5L31.9 24.5L31.8 24.4L31.1 24.4L31.0 24.3L26.6 24.3L26.5 24.4L25.1 24.4L25.0 24.5L23.9 24.5L23.8 24.6L22.0 24.6L21.9 24.7L21.2 24.7L21.2 24.8L18.0 25.1L17.4 25.3L15.3 25.5L15.2 25.6L14.8 25.6L14.7 25.7L14.3 25.7L14.2 25.8L12.7 26.0L12.7 26.0L12.2 26.0L12.2 26.1L11.7 26.1L11.7 26.2L10.5 26.4L10.5 30.6L10.6 30.7L10.6 31.0L10.8 31.0L10.8 31.0L11.7 30.9L12.2 30.7L12.7 30.7L12.7 30.6L13.2 30.6L13.2 30.5L13.6 30.5L13.7 30.5L14.1 30.5L14.2 30.4L14.6 30.4L14.7 30.3L15.1 30.3L15.2 30.2L15.6 30.2L15.7 30.1L16.1 30.1L16.7 30.0L17.2 30.0L17.8 29.8L18.3 29.8L18.3 29.7L18.8 29.7L19.3 29.6L22.1 29.2L22.1 29.1L23.6 29.0L24.2 28.8L24.7 28.8L25.3 28.6L25.8 28.6L25.9 28.6L26.4 28.6L27.0 28.4L27.6 28.4L27.7 28.3L28.2 28.3L28.3 28.2L28.9 28.2L29.0 28.2L29.6 28.2L29.7 28.1L31.6 28.0L31.7 27.9L33.1 27.9L33.2 27.8L34.9 27.8L35.0 27.9L36.2 27.9L36.3 28.0L37.5 28.1ZM10.5 17.3L10.5 21.7L11.4 21.6L12.0 21.5L12.5 21.5L12.6 21.4L13.1 21.4L13.2 21.3L13.6 21.3L13.7 21.2L16.3 21.0L16.4 20.9L18.8 20.7L18.9 20.6L20.1 20.6L20.2 20.6L24.0 20.5L24.0 20.6L26.7 20.6L26.8 20.7L27.3 20.7L27.4 20.8L28.8 21.0L30.9 21.6L31.1 21.7L31.7 21.9L34.8 23.5L36.4 24.1L37.5 24.3L37.5 20.9L35.4 20.8L35.3 20.7L34.6 20.7L34.5 20.6L33.9 20.6L33.9 20.5L33.4 20.5L33.3 20.4L32.8 20.4L32.7 20.3L31.5 20.2L29.0 19.4L28.7 19.3L27.8 19.0L27.6 18.9L24.8 17.9L22.8 17.4L22.4 17.4L22.3 17.3L21.9 17.3L21.8 17.2L20.9 17.1L20.8 17.0L19.2 17.0L19.1 16.9L14.9 16.9L14.8 17.0L13.6 17.0L13.6 17.0L12.7 17.0L12.7 17.1L11.8 17.1L11.7 17.2L11.0 17.2L10.9 17.3ZM10.5 10.5L10.5 13.4L13.6 13.4L13.7 13.5L14.7 13.5L14.8 13.6L15.4 13.6L15.5 13.6L17.0 13.8L17.1 13.9L18.3 14.0L20.2 14.5L20.6 14.7L20.8 14.7L21.2 14.9L21.4 14.9L21.7 15.0L22.0 15.0L24.6 15.9L24.9 15.9L26.2 16.2L27.1 16.3L27.2 16.4L27.7 16.4L27.8 16.4L29.8 16.6L29.9 16.7L30.6 16.7L30.7 16.8L34.2 16.9L34.3 17.0L35.3 17.0L35.3 17.1L36.3 17.1L36.4 17.2L37.5 17.2L37.5 13.7L36.2 13.6L36.1 13.5L35.4 13.5L35.3 13.4L33.2 13.2L33.1 13.2L32.2 13.2L32.1 13.1L31.1 13.1L31.1 13.0L30.1 13.0L30.0 12.9L27.2 12.8L27.1 12.8L24.5 12.7L24.5 12.6L23.3 12.6L23.2 12.5L21.6 12.4L21.5 12.3L20.9 12.3L20.8 12.3L20.4 12.3L19.8 12.1L19.3 12.1L19.3 12.0L18.9 12.0L18.8 11.9L18.5 11.9L18.4 11.8L18.1 11.8L18.0 11.8L17.7 11.8L17.6 11.7L17.3 11.7L17.2 11.6L16.9 11.6L16.8 11.5L16.5 11.5L16.4 11.4L16.0 11.4L16.0 11.4L15.6 11.4L15.5 11.3L15.2 11.3L13.9 10.9L13.0 10.9L12.5 10.7L11.5 10.6L10.9 10.4ZM10.5 6.6L10.5 7.9L11.0 7.9L11.1 8.0L12.0 8.0L12.1 8.1L13.0 8.1L13.1 8.2L16.9 8.4L16.9 8.5L17.8 8.5L17.9 8.6L18.7 8.6L18.8 8.7L20.7 8.8L20.8 8.8L22.6 8.9L22.6 9.0L23.5 9.0L23.5 9.1L24.5 9.1L24.5 9.2L26.4 9.3L26.5 9.3L27.3 9.3L27.4 9.4L28.3 9.4L28.4 9.5L29.2 9.5L29.2 9.6L30.1 9.6L30.2 9.7L31.2 9.7L31.3 9.8L32.1 9.8L32.2 9.8L33.0 9.8L33.1 9.9L35.0 10.0L35.1 10.1L36.9 10.2L37.0 10.3L37.5 10.2L37.5 6.6L37.4 6.5L36.4 6.3L36.0 6.2L35.7 6.2L35.6 6.1L35.3 6.1L35.2 6.0L34.8 6.0L34.8 5.9L32.9 5.7L32.8 5.6L32.2 5.6L32.1 5.5L30.9 5.4L30.8 5.3L30.1 5.3L30.1 5.2L28.1 5.2L28.0 5.1L26.7 5.1L26.6 5.0L21.4 5.0L21.3 5.1L18.8 5.2L18.8 5.2L18.0 5.2L17.9 5.3L17.2 5.3L17.1 5.4L15.2 5.6L15.1 5.7L14.7 5.7L14.6 5.7L14.2 5.7L14.1 5.8L13.7 5.8L13.6 5.9L13.2 5.9L13.2 6.0L12.0 6.2L11.3 6.4L10.6 6.5Z"/>' ), // the Tallinn shield, from src/logo-data.json
	wash: SVG( '<path d="M6 34h36M10 34l3-10h22l3 10M14 24l3-7h14l3 7"/><circle cx="15" cy="38" r="3"/><circle cx="33" cy="38" r="3"/><path d="M14 6v4M24 4v6M34 6v4"/>' ),
	fuel: SVG( '<rect x="9" y="8" width="20" height="32" rx="2.5"/><path d="M13 14h12v8H13zM6 40h26M29 26h4a3 3 0 0 1 3 3v6a3 3 0 0 0 6 0V18l-5-5"/>' ),
};
function pathThumb( pts ) {

	const p = []; let x0 = 1e9, x1 = - 1e9, z0 = 1e9, z1 = - 1e9;
	for ( let k = 0; k + 1 < pts.length; k += 6 ) { const x = pts[ k ], z = pts[ k + 1 ]; p.push( [ x, z ] ); x0 = Math.min( x0, x ); x1 = Math.max( x1, x ); z0 = Math.min( z0, z ); z1 = Math.max( z1, z ); }
	if ( p.length < 2 ) return ICON.jump;
	const k = 38 / Math.max( x1 - x0, z1 - z0, 1 ), ox = 24 - ( x0 + x1 ) / 2 * k, oy = 24 - ( z0 + z1 ) / 2 * k;
	const d = p.map( ( q, i ) => ( i ? 'L' : 'M' ) + ( q[ 0 ] * k + ox ).toFixed( 1 ) + ' ' + ( q[ 1 ] * k + oy ).toFixed( 1 ) ).join( '' ) + 'Z';
	return SVG( `<path d="${d}"/><circle cx="${( p[ 0 ][ 0 ] * k + ox ).toFixed( 1 )}" cy="${( p[ 0 ][ 1 ] * k + oy ).toFixed( 1 )}" r="3.2" fill="#e0442e" stroke="none"/>` );

}

function sprintThumb( s ) {

	let dx = s.b[ 0 ] - s.a[ 0 ], dz = s.b[ 1 ] - s.a[ 1 ]; const l = Math.hypot( dx, dz ) || 1; dx /= l; dz /= l;
	const ax = 24 - dx * 17, ay = 24 - dz * 17, bx = 24 + dx * 17, by = 24 + dz * 17;
	return SVG( `<path d="M${ax.toFixed( 1 )} ${ay.toFixed( 1 )}Q${( 24 - dz * 9 ).toFixed( 1 )} ${( 24 + dx * 9 ).toFixed( 1 )} ${bx.toFixed( 1 )} ${by.toFixed( 1 )}" stroke-dasharray="4 3.5"/><circle cx="${ax.toFixed( 1 )}" cy="${ay.toFixed( 1 )}" r="3.6" fill="#3ecf6a" stroke="none"/><circle cx="${bx.toFixed( 1 )}" cy="${by.toFixed( 1 )}" r="3.6" fill="#e0442e" stroke="none"/>` );

}

const EV_CATS = [ [ 'circuit', 'Ringrajad' ], [ 'sprint', 'Sprint' ], [ 'drag', 'Kiirendus' ], [ 'drift', 'Drift' ], [ 'gym', 'Vigursõit' ], [ 'off', 'Maastik' ], [ 'jump', 'Hüpped' ], [ 'fb', 'Jalgpall' ], [ 'drone', 'Droon' ], [ 'resc', 'Väljakutsed' ], [ 'find', 'Avastused' ] ];
let evCat = store.get( 'evcat', 'circuit' ), evKey = null, detGen = 0, detT = 0;
const leadersCache = { t: 0, v: null };
async function leadersNow() {

	if ( leadersCache.v && Date.now() - leadersCache.t < 45000 ) return leadersCache.v;
	const L = await account.leaders();
	if ( L ) { leadersCache.v = L; leadersCache.t = Date.now(); }
	return L;

}

// the detail pane: map and route, a few numbers, what the thing is, and its leaderboard
function openIntro( o ) { showDetail( o ); }
const setInTab = initTabs( $( 'in-tabs' ), { info: $( 'in-text' ), lb: $( 'in-lb' ) } );
// the kind (colour, src/kinds.js) of a leaderboard id: circuits, gymkhana, sprints and the daily drive, drift areas
function boardKind( id ) {

	if ( ! id || ! game.data ) return null;
	if ( id.startsWith( 'sprint.' ) || id.startsWith( 'daily.' ) ) return 'sprint';
	if ( id === 'drift' || id.startsWith( 'zone.' ) ) return 'drift';
	if ( id === 'courier' || id.startsWith( 'polt.' ) ) return 'courier';
	if ( id.startsWith( 'fb.' ) ) return 'fb';
	if ( id.startsWith( 'drag.' ) ) return 'drag';
	if ( id.startsWith( 'drone.' ) ) return 'drone';
	if ( id.startsWith( 'off.' ) ) return 'off';
	if ( id.startsWith( 'resc.' ) ) return id[ 5 ] === 'm' ? 'med' : 'fire';
	if ( id.startsWith( 'wash.' ) ) return 'wash';
	if ( id === 'patrol' || id.startsWith( 'patrol.' ) ) return 'patrol';
	if ( id.startsWith( 'bk.' ) ) return null;
	if ( /^(jump|st)\.|^speed$/.test( id ) ) return null;
	const T = game.data.tracks.find( x => x.id === id.replace( /\.r$/, '' ) );
	return T ? ( T.gym ? 'gym' : 'circuit' ) : null;

}

function showDetail( o ) {

	intro = o;
	{ const k = o.k || boardKind( o.board ); if ( k ) $( 'in-kind' ).dataset.k = k; else delete $( 'in-kind' ).dataset.k; }
	$( 'in-kind' ).textContent = o.kind; $( 'in-title' ).textContent = o.title;
	// the description is read in two seconds (Martin, 14 Dec 2026): short points, one per line of o.text, never a paragraph to read through.
	// o.day (Polt): the day's challenge as a card above them; o.cta: the start button's own words
	{

		const T = $( 'in-text' ), k = o.k || boardKind( o.board ), mk = ( tag, cls, txt ) => { const e = document.createElement( tag ); if ( cls ) e.className = cls; if ( txt != null ) e.textContent = txt; return e; };
		T.innerHTML = ''; if ( k ) T.dataset.k = k; else delete T.dataset.k;
		if ( o.day ) {

			const D = o.day, c = mk( 'div', 'in-day' + ( D.done ? ' done' : '' ) ), bar = mk( 'div', 'ui-bar' ), fill = mk( 'i' );
			fill.style.width = Math.round( Math.min( 1, D.p / D.goal ) * 100 ) + '%'; bar.append( fill );
			c.append( mk( 'span', 'ui-label', `${t( 'Tänane väljakutse' )} | +${D.xp} XP` ), mk( 'b', '', D.text ), bar, mk( 'small', '', D.done ? t( 'Tehtud' ) : D.note ) );
			T.append( c );

		}

		const L = String( o.text || '' ).split( '\n' ).filter( x => x.trim() );
		if ( L.length > 1 ) { const ul = mk( 'ul' ); for ( const x of L ) ul.append( mk( 'li', '', x ) ); T.append( ul ); } else if ( L.length ) T.append( mk( 'p', '', L[ 0 ] ) );
		$( 'in-go' ).textContent = o.cta || t( 'Alusta' );

	}
	// variant C: the middle column's head, and what fills it (a board, the page's own table, or the map when neither)
	$( 'eb-kind' ).textContent = o.kind; $( 'eb-title' ).textContent = o.title;
	{ const k = o.k || boardKind( o.board ); if ( k ) $( 'eb-kind' ).dataset.k = k; else delete $( 'eb-kind' ).dataset.k; }
	$( 'ev-detail' ).classList.toggle( 'nob', ! o.board && ! o.table );
	$( 'eb-tab' ).innerHTML = ''; $( 'in-side' ).innerHTML = ''; $( 'eb-filt' ).innerHTML = '';
	if ( o.table ) o.table( $( 'eb-tab' ), $( 'in-side' ), $( 'eb-filt' ) );
	// the start place, one button (Live linn, 15 Dec 2026: the list of places took half the page)
	$( 'in-place' ).style.display = o.place ? '' : 'none';
	if ( o.place ) { const paint = () => { $( 'in-place' ).textContent = t( 'Alguskoht' ) + ': ' + ( livePlace < 0 ? t( 'Kus pooleli jäid' ) + ' (' + career.districtOf( vehicle.pos.x, vehicle.pos.z ) + ')' : t( PLACES[ livePlace ].name ) ) + '  ⇄'; }; paint(); $( 'in-place' ).onclick = () => { livePlace = livePlace + 1 >= PLACES.length ? - 1 : livePlace + 1; paint(); }; }
	$( 'in-stats' ).innerHTML = '';
	for ( const [ v, l ] of o.stats || [] ) { const d = document.createElement( 'div' ); d.innerHTML = '<b></b><small></small>'; d.children[ 0 ].textContent = v; d.children[ 1 ].textContent = l; $( 'in-stats' ).append( d ); }
	$( 'in-dir' ).style.display = o.dir ? '' : 'none';
	if ( o.dir ) { $( 'in-dir' ).textContent = t( 'Suund' ) + ': ' + t( o.dir.rev ? 'Tagurpidi' : 'Õigetpidi' ) + '  ⇄'; $( 'in-dir' ).onclick = o.dir.flip; }
	// the ghost car to race: your own best, the leaderboard's best (when it beats yours) or none
	$( 'in-rival' ).style.display = o.rival ? '' : 'none';
	if ( o.rival ) {

		const MODES = [ [ 'rival', 'Rivaal' ], [ 'top', 'Edetabeli parim' ], [ 'own', 'Minu parim' ], [ 'off', 'Puudub' ] ];
		const picked = () => game.ghostPick && game.ghostPick.track === o.board ? game.ghostPick.u : null;
		const paint = () => {

			const u = picked();
			$( 'in-rival' ).textContent = t( 'Kummitus' ) + ': ' + ( u || t( ( MODES.find( m => m[ 0 ] === game.rivalMode ) || MODES[ 0 ] )[ 1 ] ) ) + '  ⇄';
			for ( const b of $( 'eb-tab' ).querySelectorAll( '.lbr.ghost' ) ) b.classList.toggle( 'picked', b.dataset.u === u );

		};
		o.paintRival = paint;
		paint();
		// a player picked off the board goes back to the modes; otherwise the next mode
		$( 'in-rival' ).onclick = () => { if ( picked() ) { game.pickGhostOf( null ); return paint(); } const i = MODES.findIndex( m => m[ 0 ] === game.rivalMode ); game.setRivalMode( MODES[ ( i + 1 ) % MODES.length ][ 0 ] ); paint(); };

	}

	// a challenge: a link that opens this event with your ghost to race
	{

		const mine = o.rival && o.board && account.user && game.best( o.board );
		$( 'in-dare' ).style.display = mine ? '' : 'none';
		if ( mine ) $( 'in-dare' ).onclick = () => shareDare( o.board, o.title, game.best( o.board ).t );

	}
	introMap.zones = o.zones ? big.zones : null; introMap.zoneAll = true; // the menu's map keeps the outlines; the maps in the game show only the starts
	introMap.route = o.route || null; introMap.marks = o.marks || []; introMap.heat = o.heat || null; // heat: Kaardipatrull
	const pts = [ ...( o.route || [] ) ]; for ( const m of o.marks || [] ) pts.push( m.E, m.N );
	introMap.fit( pts, 1.35 );
	if ( o.focus ) { const [ E, N ] = EN_( o.focus[ 0 ], o.focus[ 1 ] ); pts.length = 0; pts.push( E - o.focus[ 2 ], N - o.focus[ 2 ], E + o.focus[ 2 ], N + o.focus[ 2 ] ); introMap.fit( pts, 1 ); }
	else if ( pts.length <= 2 ) introMap.mpp = 2.2;
	$( 'in-tabs' ).style.display = o.board ? '' : 'none';
	const lbOn = o.board && $( 'in-tabs' ).querySelector( '[data-t=lb][aria-selected=true]' );
	setInTab( lbOn ? 'lb' : 'info' );
	// the leaderboard follows a moment after the focus stops moving down the list
	$( 'in-lb' ).textContent = '';
	clearTimeout( detT );
	if ( o.board ) { const gen = ++ detGen; detT = setTimeout( () => loadDetailBoard( o, gen ), 180 ); }

}

// the mode pages in variant C (15 Dec 2026, Martin: every mode page in the boards' style): the event's board fills the
// middle (#ev-board: its name, the time chips or the event's other boards, the banded table), the right column has the
// map, the points, the top three and your card above Alusta. A row with a ghost picks that ghost; any other row opens the board.
let evSince = '';
async function loadDetailBoard( o, gen ) {

	const id = o.boardNow || o.board, info = boardInfo( id ), tab = $( 'eb-tab' ), side = $( 'in-side' ), filt = $( 'eb-filt' );
	tab.innerHTML = ''; side.innerHTML = ''; filt.innerHTML = '';
	const chip = ( name, on, fn ) => { const c = mkEl( 'button', 'chip nav', name ); c.setAttribute( 'aria-pressed', on ); c.onclick = fn; filt.append( c ); };
	if ( o.boards ) for ( const [ b, l ] of o.boards ) chip( t( l ), b === id, () => { o.boardNow = b; loadDetailBoard( o, ++ detGen ); } );
	else for ( const [ k, name ] of [ [ '', 'Üldine' ], [ 'week', 'Nädal' ], [ 'day', 'Täna' ] ] ) chip( t( name ), k === evSince, () => { evSince = k; loadDetailBoard( o, ++ detGen ); } );
	const since = o.boards ? '' : evSince;
	tab.append( mkEl( 'div', 'lbnote', t( 'Laen edetabelit…' ) ) );
	const B = await account.boardFull( id, since );
	if ( gen !== detGen || intro !== o ) return;
	tab.innerHTML = '';
	if ( ! B ) { tab.append( mkEl( 'div', 'lbnote', t( 'Edetabelit ei saanud laadida. Proovi hiljem uuesti.' ) ) ); return; }
	// players with a ghost on this board can be raced: pick one off the table
	const ghosts = o.rival && B.rows.length ? new Set( await Promise.resolve( account.ghosts( id ) ).catch( () => [] ) || [] ) : new Set();
	if ( gen !== detGen || intro !== o ) return;
	const canRace = r => ghosts.has( r.username ) && ! r.mine;
	const pick = r => { if ( canRace( r ) ) { game.pickGhostOf( id, r.username ); o.paintRival && o.paintRival(); toast( t( 'Kummitus' ) + ': ' + r.username ); } else gotoBoard( id ); };
	const rows = B.rows, mi = rows.findIndex( r => r.mine );
	boardTableC( tab, info, rows, mi, pick, since, ( b, r ) => { if ( canRace( r ) ) { b.classList.add( 'ghost' ); b.title = t( 'Vali kummituseks' ); } } );
	const all = mkEl( 'button', 'lbnote lball nav', t( 'Ava täielik edetabel' ) + ' ›' ); all.onclick = () => gotoBoard( id ); tab.append( all );
	boardSideC( side, info, rows, B.me, mi, null, pick );
	o.paintRival && o.paintRival();

}

// a phone shows the detail as a page of its own
function openDetail() { if ( isNarrow() ) document.body.classList.add( 'detail-open' ); }
function closeDetail() {

	document.body.classList.remove( 'detail-open' );
	const sel = document.querySelector( menuView === 'boards' ? '#lb-list [aria-pressed=true]' : '#ev-list [aria-pressed=true]' );
	focusOn( sel );

}

$( 'in-back' ).onclick = closeDetail;
$( 'lb-back' ).onclick = () => menuBack();
$( 'in-go' ).onclick = () => { const o = intro; if ( ! o ) return; document.body.classList.remove( 'detail-open' ); track( 'mode', o.board || o.title, S.car ); o.go(); };
{

	// the map in the detail pane can be dragged and zoomed like the big one
	const c = $( 'introc' ); let d = null;
	c.addEventListener( 'pointerdown', e => { d = [ e.clientX, e.clientY ]; c.setPointerCapture( e.pointerId ); } );
	c.addEventListener( 'pointermove', e => { if ( ! d ) return; introMap.pan( e.clientX - d[ 0 ], e.clientY - d[ 1 ] ); d = [ e.clientX, e.clientY ]; } );
	c.addEventListener( 'pointerup', () => { d = null; } );
	c.addEventListener( 'wheel', e => { e.preventDefault(); const r = c.getBoundingClientRect(); introMap.zoomAt( e.deltaY > 0 ? 1.2 : 1 / 1.2, e.clientX - r.left, e.clientY - r.top ); }, { passive: false } );

}
const STUNT_TEXT = '14 hüpet: kikkerid 0,8 kuni 8 m, kolm vahehüpet, megahüpe ja hüpe üle maja\nIgal hüppel on oma rekord: kaugus servast maandumiseni\nFreestyle: 4 minutit, punkte annavad driftid ja hüpped koos\nHüpe kasvatab kombot, drift pärast maandumist hoiab selle elus\nKukkumine kaotab kombo';
const JUMP_TEXT = {
	kick: 'Sõida otse ja kiirusega peale\nKaugus mõõdetakse serva kollasest triibust maandumiseni\nHüpe läheb kirja, kui maandud ratastele',
	table: 'Kikker, lame laud ja laskumine\nÕige kiirusega maandud laskumisele\nKaugus mõõdetakse serva kollasest triibust maandumiseni\nHüpe läheb kirja, kui maandud ratastele',
	mound: 'Sõida kuhjast üles ja lenda üle serva karjääri põhjale\nKaugus mõõdetakse serva kollasest triibust maandumiseni\nHüpe läheb kirja, kui maandud ratastele',
	gap: 'Kikker, tühimik ja pikk maandumismägi\nLiiga aeglaselt sõidad maandumismäe nõlva sisse\nÕhus tõstab gaas nina ja pidur langetab\nHüpe läheb kirja, kui maandud ratastele',
};
function evCatalog() {

	const d = game.data, cats = { circuit: [], sprint: [], drift: [], jump: [], find: [], fb: [], drag: [], drone: [], resc: [], off: [] }, ORDER = [ 'circuit', 'sprint', 'drift', 'jump', 'find' ];
	let cur = cats.circuit, hi = 0;
	const row = ( title, right, sub, fn, board ) => cur.push( { title, right, sub, fn, board } );
	const head = () => { cur = cats[ ORDER[ hi ++ ] ]; };

	const P = game.progress();
	head();
	d.tracks.forEach( ( T, i ) => {

		const b = game.best( T.id ), km = ( T.len / 1000 ).toFixed( 1 ) + ' km';
		const br = game.best( T.id + '.r' );
		row( t( T.name ), b ? fmtTime( b.t ) : '-:--', `${T.gym ? Math.round( T.len ) + ' m' : km} | ${T.gates.length} ${t( 'väravat' )}${br ? ' | ' + t( 'tagurpidi' ) + ' ' + fmtTime( br.t ) : ''}`, () => {

			const show = rev => {

				const U = rev ? game.reverseOf( T ) : T, bb = game.best( U.id ), ukm = ( U.len / 1000 ).toFixed( 1 ) + ' km';
				const route = []; for ( let k = 0; k < U.pts.length; k += 3 ) route.push( ...EN_( U.pts[ k ], U.pts[ k + 1 ] ) );
				if ( ! T.open ) route.push( route[ 0 ], route[ 1 ] );
				openIntro( { kind: t( T.gym ? 'Vigursõit' : 'Ringrada' ), title: t( T.name ), board: U.id, text: T.intro ? t( T.intro ) : T.gym ? t( T.id === 'terminal' ? 'Sõida läbi väravate nende järjekorras\nSlaalom, lennukite alt läbi, täisring ümber posti\nIga maha sõidetud koonus: +1 sekund' : 'Sõida läbi väravate nende järjekorras, valged jooned näitavad rada\nSlaalom, tagasipöörded, täisring ümber posti\nIga maha sõidetud koonus: +1 sekund\nKäsipidur (tühik) aitab pöördeid driftiga võtta' ) : t( 'Sõida läbi kollaste väravate nende järjekorras\nPunane värav on start ja finiš\nRingid jooksevad järjest, iga ringi aeg läheb kirja\nKummitusauto sõidab kaasa: alista ta ja saad lisa-XP-d' ),
					stats: [ [ ukm, t( 'pikkus' ) ], [ String( U.gates.length ), t( 'väravat' ) ], [ bb ? fmtTime( bb.t ) : '-:--', t( 'parim' ) ] ], route,
					dir: T.gym ? null : { rev, flip: () => show( ! rev ) }, rival: true, // a vigursõit has one way round: its kickers and stop box
					marks: T.open ? [ mk( U.pts[ 0 ], U.pts[ 1 ], '#e0442e', t( 'START' ), 10, true ), mk( U.pts[ U.pts.length - 3 ], U.pts[ U.pts.length - 2 ], '#e0442e', t( 'FINIŠ' ), 10, true ) ]
						: [ mk( U.pts[ 0 ], U.pts[ 1 ], '#e0442e', t( 'START' ) + ' / ' + t( 'FINIŠ' ), 10, true ) ], go: () => { startGame(); game.startCircuit( i, rev ); } } );

			};

			show( false );

		} );

	} );
	head();
	d.sprints.forEach( ( s, i ) => {

		const sid = s.id || 'sprint.' + i, b = game.best( sid ), km = ( s.air / 1000 ).toFixed( 1 ) + ' km';
		row( s.name, b ? fmtTime( b.t ) : '-:--', `${km} ${t( 'linnulennult' )}`, () => openIntro( { kind: t( 'Sprint' ), title: s.name, board: sid, text: s.train ? t( 'Elroni rong väljub sinuga samal hetkel ja peatub igas vahepeatuses\nJõua järgmisse jaama enne rongi, tee valid ise\nRööbastel ja perroonidel tohib sõita: seal aeg kiiremini ei jookse\nTõkkepuud lähevad katki, rong mitte' ) : t( 'Stardist finišisse nii kiiresti kui saad, tee valid ise\nPüsi tänavatel: murul, hoovis ja platsil jookseb kell 3 korda kiiremini\nFiniš: punane märk minikaardil ja punane värav tänaval\nKaart avaneb M-klahviga' ),
			stats: [ ...( s.train && trainTime( s ) ? [ [ fmtTime( trainTime( s ) ), t( 'rongi aeg' ) ] ] : [] ), [ km, t( 'linnulennult' ) ], [ b ? fmtTime( b.t ) : '-:--', t( 'parim' ) ] ], rival: true,
			marks: [ mk( s.a[ 0 ], s.a[ 1 ], '#3ecf6a', t( 'START' ), 13, true ), mk( s.b[ 0 ], s.b[ 1 ], '#e0442e', t( 'FINIŠ' ), 13, true ) ], go: () => { startGame(); game.startSprint( i ); } } ) );

	} );
	head();
	// the drift areas: a four-minute session each, started here or by stopping inside the area in free roam
	const fmtP = n => n ? Math.round( n ).toLocaleString( 'et-EE' ) : '-';
	const areaTxt = a => a > 99000 ? ( a / 1e6 ).toFixed( 2 ).replace( '.', ',' ) + ' km²' : Math.round( a / 100 ) * 100 + ' m²';
	d.zones.forEach( ( z, i ) => row( z.name, fmtP( game.dzBest[ z.id ] ), `${Math.round( DRIFT_SECS / 60 )} min | ${areaTxt( z.area )}`, () => openIntro( { kind: t( z.stunt ? 'Stuntpark' : 'Driftiväljak' ), title: z.name, board: 'zone.dz.' + z.id, text: z.stunt ? t( STUNT_TEXT ) : z.text ? t( z.text ) : t( '4 minutit: kogu nii palju driftipunkte kui saad\nPunkte annab ainult ala sees lõpetatud kombo\nNurk × kiirus, hea stiil kasvatab kordajat\nPuudutus poolitab kordaja, kokkupõrge või spinn kaotab kombo\nAlast väljas üle 20 sekundi: sessioon lõpeb' ),
		stats: [ [ fmtP( game.dzBest[ z.id ] ), t( 'rekord' ) ], [ Math.round( DRIFT_SECS / 60 ) + ' min', t( 'aega' ) ], [ areaTxt( z.area ), t( 'ala' ) ] ], marks: [ mk( z.start[ 0 ], z.start[ 1 ], '#ff9a2e', t( 'START' ), 7, true ) ], zones: true, focus: [ z.c[ 0 ], z.c[ 1 ], z.r * 1.25 + 40 ], go: () => { game.stop(); startGame(); game.startDrift( i ); } } ) ) );
	head();
	{

		const B = game.jumpBest, f = ( r, n, u ) => r ? r.v.toFixed( n ) + ' ' + u : '-';
		row( t( 'Hüppe rekordid' ), f( B.dist, 1, 'm' ), `${t( 'õhus' )} ${f( B.air, 2, 's' )} | ${t( 'kõrgus' )} ${f( B.h, 1, 'm' )}`, () => openIntro( { kind: t( 'Hüpped' ), title: t( 'Hüppe rekordid' ), text: t( 'Hüpped on sõites alati sees\nKolm rekordit: pikkus, aeg õhus ja kõrgus\nHüpe läheb kirja, kui maandud ratastele\nOtsi künkaid, kaldteid ja parkimismaju' ),
			stats: [ [ f( B.dist, 1, 'm' ), t( 'pikkus' ) ], [ f( B.air, 2, 's' ), t( 'õhus' ) ], [ f( B.h, 1, 'm' ), t( 'kõrgus' ) ] ], marks: [ mk( vehicle.pos.x, vehicle.pos.z, '#ffb400', t( 'START' ), 8 ) ], go: () => { game.stop(); startGame(); } } ) );
		const ru = airport.runUp(), rp = airport.rd;
		row( t( 'Lennujaama hüppemägi' ), f( B.dist, 1, 'm' ), t( 'Neli hüppemäge mööda lennurada, suurim idaotsas' ), () => openIntro( { kind: t( 'Hüpped' ), title: t( 'Lennujaama hüppemägi' ), text: t( 'Neli hüppemäge mööda lennurada, iga 800 m tagant, suurim idaotsas\nTäisgaas ja hoia auto sirge, pärast maandumist tuleb järgmine\nKollased jooned näitavad kaugust iga 25 m tagant\nHüpe läheb kirja, kui maandud ratastele' ),
			stats: [ [ f( B.dist, 1, 'm' ), t( 'pikkus' ) ], [ f( B.air, 2, 's' ), t( 'õhus' ) ], [ '3,2 m', t( 'mäe kõrgus' ) ] ], marks: [ mk( ru.x, ru.z, '#3ecf6a', t( 'START' ), 9, true ), mk( rp.lx, rp.lz, '#ffb400', t( 'Hüppemägi' ), 9, true ) ], focus: [ ( ru.x + rp.lx ) / 2, ( ru.z + rp.lz ) / 2, 1900 ], go: () => { game.stop(); startGame(); game.goTo( ru.x, ru.z, ru.yaw ); } } ) );
		// the Nõmme ski jump (src/skijump.js): its board is jump.nomme (evItems)
		const SB = game.sjBest, sp = skijump.start(), pl = skijump.pillar;
		row( t( 'Nõmme suusahüppemägi' ), SB ? SB.v.toFixed( 1 ) + ' m' : '-', t( 'K50 | HS60, mõõdetakse mööda mäge' ), () => openIntro( { kind: t( 'Hüpped' ), title: t( 'Nõmme suusahüppemägi' ), board: 'jump.nomme', text: t( 'Peatu hüppemäe all valges ringis: auto viiakse torni tippu\nRohelise tulega sõida hoovälja mööda alla\nÕhus tõstab gaas nina ja pidur langetab\nPikkus mõõdetakse mööda mäge: punane joon K-punkt (50 m), sinine HS (60 m)\nHüpe läheb kirja, kui maandud ratastele' ),
			stats: [ [ SB ? SB.v.toFixed( 1 ) + ' m' : '-', t( 'rekord' ) ], [ '50 m', t( 'K-punkt' ) ], [ '35 m', t( 'torni kõrgus' ) ] ], marks: [ mk( sp.x, sp.z, '#3ecf6a', t( 'START' ), 9, true ), mk( pl.x, pl.z, '#ff7a1a', t( 'Valgussammas' ), 8, true ) ], focus: [ ( sp.x + pl.x ) / 2, ( sp.z + pl.z ) / 2, 500 ], go: () => { game.stop(); startGame(); game.startSkiJump(); } } ) );
		// the street jumps (src/street-jumps.json): crests on real streets, each with its own board jump.street.<id>
		for ( const S of STREET_JUMPS ) {

			const b = game.sjsBest[ S.id ], [ sx, sz, sy ] = S.start;
			row( t( S.name ), b ? b.v.toFixed( 1 ) + ' m' : '-', `${S.where} | ${t( 'tänavahüpe' )}`, () => openIntro( { kind: t( 'Hüpped' ), title: t( S.name ), board: 'jump.street.' + S.id, text: t( 'Päris tänav, mis tõuseb harjale ja kukub teisel pool järsult alla\nKiirenda mäest üles: mida kiiremini harjale jõuad, seda kaugemale lendad (üle 50 m)\nKaugus mõõdetakse harjast maandumiseni\nHüpe läheb kirja, kui maandud ratastele' ),
				stats: [ [ b ? b.v.toFixed( 1 ) + ' m' : '-', t( 'rekord' ) ], [ S.rise.toFixed( 1 ).replace( '.', ',' ) + ' m', t( 'tõus harjani' ) ] ],
				marks: [ mk( sx, sz, '#3ecf6a', t( 'START' ), 9, true ), mk( S.x, S.z, '#ffb400', t( 'Hari' ), 9, true ) ], focus: [ ( sx + S.x ) / 2, ( sz + S.z ) / 2, 300 ], go: () => { game.stop(); startGame(); game.goTo( sx, sz, sy ); } } ), 'jump.street.' + S.id );

		}
		// the Harku stuntpark (src/stuntpark.js): the park itself (in through the gate on Harku tee) and every jump with its own board
		{

			const en = stuntpark.entrance, zi = d.zones.findIndex( z => z.stunt ), Z = d.zones[ zi ];
			row( t( 'Harku stuntpark' ), Z ? fmtP( game.dzBest[ Z.id ] ) : '-', t( 'Karjäär Harku tee ääres: 14 hüpet, vigursõit, freestyle' ), () => openIntro( { kind: t( 'Stuntpark' ), title: t( 'Harku stuntpark' ), board: Z ? 'zone.dz.' + Z.id : undefined, text: t( STUNT_TEXT ),
				stats: [ [ String( stuntpark.jumps.length ), t( 'hüpet' ) ], [ Z ? fmtP( game.dzBest[ Z.id ] ) : '-', t( 'freestyle rekord' ) ], [ Object.keys( game.hpBest ).length + '/' + stuntpark.jumps.length, t( 'hüppel tulemus' ) ] ],
				marks: [ mk( en.x, en.z, '#3ecf6a', t( 'VÄRAV' ), 9, true ), ...stuntpark.jumps.map( f => { const [ x, z ] = f.at( f.L, 0 ); return mk( x, z, '#f4f7fb', t( f.name ), 6 ); } ) ], focus: [ stuntpark.cx, stuntpark.cz, 1100 ], go: () => { game.stop(); startGame(); game.goTo( en.x, en.z, en.yaw ); } } ) );
			for ( const f of stuntpark.jumps ) {

				const b = game.hpBest[ f.id ], ru = stuntpark.runUp( f ), [ lx, lz ] = f.at( f.L, 0 );
				row( t( f.name ), b ? b.v.toFixed( 1 ) + ' m' : '-', `Harku | ${f.H.toFixed( 1 ).replace( '.', ',' )} m | ${f.th}°`, () => openIntro( { kind: t( 'Hüpped' ), title: t( f.name ), board: 'jump.harku.' + f.id, text: t( JUMP_TEXT[ f.t ] ),
					stats: [ [ b ? b.v.toFixed( 1 ) + ' m' : '-', t( 'rekord' ) ], [ f.H.toFixed( 1 ).replace( '.', ',' ) + ' m', t( 'hüppe kõrgus' ) ], [ f.th + '°', t( 'hüppenurk' ) ] ],
					marks: [ mk( ru.x, ru.z, '#3ecf6a', t( 'START' ), 9, true ), mk( lx, lz, '#ffb400', t( f.name ), 9, true ) ], focus: [ ( ru.x + lx ) / 2, ( ru.z + lz ) / 2, 260 ], go: () => { game.stop(); startGame(); game.goTo( ru.x, ru.z, ru.yaw, true ); } } ), 'jump.harku.' + f.id );

			}

		}

	}
	head();
	const top = Math.max( 0, ...Object.values( game.camBest ) );
	row( t( 'Kiiruskaamerad' ), `${P.cams}/${P.camsAll}`, top ? `${t( 'Suurim kiirus' )}: ${top} km/h` : '', () => {

		const i = Math.max( 0, d.cams.findIndex( ( q, k ) => ! q[ 4 ] && ! game.camBest[ k ] ) ), c = d.cams[ i ];
		openIntro( { kind: t( 'Avastused' ), title: t( 'Kiiruskaamerad' ), text: t( 'Sõida kaamerast mööda nii kiiresti kui julged\nKirja läheb sinu suurim kiirus iga kaamera all\nKaamerad on kaardil punased täpid\nAlustad esimese käimata kaamera juurest' ),
			stats: [ [ `${P.cams}/${P.camsAll}`, t( 'leitud' ) ], [ top ? top + ' km/h' : '-', t( 'rekord' ) ] ],
			marks: d.cams.flatMap( ( q, k ) => q[ 4 ] ? [] : [ mk( q[ 0 ], q[ 1 ], game.camBest[ k ] ? '#8a8f98' : '#e0442e', k === i ? t( 'START' ) : game.camBest[ k ] ? game.camBest[ k ] + '' : '', k === i ? 9 : 6 ) ] ), go: () => { game.stop(); startGame(); game.goTo( c[ 0 ], c[ 1 ] ); } } );

	} );
	row( t( 'Vaatekohad' ), `${P.views}/${P.viewsAll}`, '', () => {

		const i = Math.max( 0, d.views.findIndex( ( q, k ) => ! q.off && ! game.found.views.has( k ) ) ), v = d.views[ i ];
		openIntro( { k: 'view', kind: t( 'Avastused' ), title: t( 'Vaatekohad' ), text: t( 'Sinised valgussambad on vaatekohad\nSõida ketta sisse ja jää seisma: kaamera tõuseb droonina õhku\nKäidud koht läheb halliks, ka kaardil' ),
			stats: [ [ `${P.views}/${P.viewsAll}`, t( 'leitud' ) ] ], marks: d.views.flatMap( ( q, k ) => q.off ? [] : [ mk( q[ 1 ], q[ 2 ], kindCol( 'view', game.found.views.has( k ) ), q[ 0 ], k === i ? 10 : 7, k === i ) ] ), go: () => { game.stop(); startGame(); game.goTo( v[ 1 ], v[ 2 ] ); } } );

	} );
	row( t( 'Tanklad' ), `${P.fuel}/${P.fuelAll}`, Object.keys( CHAIN_TOTAL ).filter( c => CHAIN_TOTAL[ c ] > 1 ).map( c => `${c} ${STATIONS.filter( q => q.chain === c && game.found.fuel.has( q.k ) ).length}/${CHAIN_TOTAL[ c ]}` ).slice( 0, 4 ).join( ' | ' ), () => {

		const near = STATIONS.filter( q => ! game.found.fuel.has( q.k ) ).sort( ( a, b ) => Math.hypot( a.x - vehicle.pos.x, a.z - vehicle.pos.z ) - Math.hypot( b.x - vehicle.pos.x, b.z - vehicle.pos.z ) )[ 0 ] || STATIONS[ 0 ];
		openIntro( { k: 'fuel', kind: t( 'Avastused' ), title: t( 'Tanklad' ), text: t( 'Ligi sada tanklat, kaardil kollased (käidud hallid)\nVabasõidus kulub kütust: rahulikult sõites kestab täis paak kuni 60 km, gaas põhjas 15 km\nTankimiseks peatu varikatuse all tankuri kõrval\nUus tankla annab XP-d, terve kett lisaboonuse\nIga tankimine: +25 % XP viieks minutiks' ),
			stats: [ [ `${P.fuel}/${P.fuelAll}`, t( 'leitud' ) ], [ '+25 %', t( 'XP 5 minutiks' ) ] ],
			marks: STATIONS.map( q => mk( q.x, q.z, game.found.fuel.has( q.k ) ? '#8a8f98' : '#ffb400', q === near ? t( 'START' ) : '', q === near ? 9 : 5, q === near ) ), go: () => { game.stop(); startGame(); game.goTo( near.x, near.z ); } } );

	} );
	row( t( 'Tallinna märgid' ), `${P.tokens}/${P.tokensAll}`, '', () => openIntro( { k: 'token', kind: t( 'Avastused' ), title: t( 'Tallinna märgid' ), text: t( '100 Tallinna logo kujulist märki, peamiselt suurtel teedel\nMärk ilmub minikaardile umbes 300 m pealt\nSõida märgist läbi, et see kokku korjata\n25 märki: Celica GT-Four | 50: Skyline R34 | 75: GR Yaris Rally1 | 100: Ferrari F40 LB-Works' ),
		stats: [ [ `${P.tokens}/${P.tokensAll}`, t( 'leitud' ) ] ], marks: [ mk( vehicle.pos.x, vehicle.pos.z, '#ffb400', t( 'START' ), 8 ) ], go: () => { game.stop(); startGame(); } } ) );
	row( t( 'Pesulad' ), `${P.wash}/${P.washAll}`, Object.keys( WASH_TOTAL ).filter( c => WASH_TOTAL[ c ] > 2 ).map( c => `${c} ${WASHES.filter( q => q.ch === c && game.found.wash.has( q.k ) ).length}/${WASH_TOTAL[ c ]}` ).slice( 0, 4 ).join( ' | ' ), () => {

		const near = WASHES.filter( q => ! game.found.wash.has( q.k ) ).sort( ( a, b ) => Math.hypot( a.x - vehicle.pos.x, a.z - vehicle.pos.z ) - Math.hypot( b.x - vehicle.pos.x, b.z - vehicle.pos.z ) )[ 0 ] || WASHES[ 0 ];
		openIntro( { k: 'wash', kind: t( 'Avastused' ), title: t( 'Pesulad' ), text: t( 'Auto läheb sõites mustaks: asfaldil aeglaselt, murul, kruusal ja liival kiiresti\nAutomaatpesula: sõida uksest sisse, väljud teiselt poolt puhtana\nIseteenindus on Mündipesu: 60 sekundit, vaht peale, survepesuga maha, läige lõpuks\nJuga püsib töös: kordaja kasvab kuni x3. Iga puhas paneel ja iga üle jäänud sekund annab punkte\nPronks 700, hõbe 1100, kuld 1450 punkti. Kuld: +35 % XP viieks minutiks, muidu +25 %\nKäsipesula: peatu märgitud kohal' ), board: COIN_BOARD,
			stats: [ [ `${P.wash}/${P.washAll}`, t( 'leitud' ) ], [ Math.round( dirt.lvl * 100 ) + ' %', t( 'auto mustus' ) ], [ game.coin.best ? game.coin.best.toLocaleString( 'et-EE' ) : '-', t( 'Mündipesu rekord' ) ], [ game.coin.medals.slice().reverse().join( ' / ' ), t( 'kuld / hõbe / pronks' ) ] ],
			marks: WASHES.map( q => mk( q.x, q.z, kindCol( 'wash', game.found.wash.has( q.k ) ), q === near ? t( 'START' ) : '', q === near ? 9 : 5, q === near ) ), go: () => { game.stop(); startGame(); const a = q => [ q.x - q.ux * ( q.l / 2 + ( q.t === 0 ? 9 : 6 ) ), q.z - q.uz * ( q.l / 2 + ( q.t === 0 ? 9 : 6 ) ) ]; game.goTo( ...a( near ), Math.atan2( near.ux, near.uz ) ); } } );

	} );

	row( t( 'Laadijad' ), `${P.charge}/${P.chargeAll}`, Object.keys( BRAND_TOTAL ).sort( ( a, b ) => BRAND_TOTAL[ b ] - BRAND_TOTAL[ a ] ).map( c => `${c} ${CHARGERS.filter( q => q.brand === c && game.found.charge.has( q.k ) ).length}/${BRAND_TOTAL[ c ]}` ).slice( 0, 4 ).join( ' | ' ), () => {

		const near = CHARGERS.filter( q => ! game.found.charge.has( q.k ) ).sort( ( a, b ) => Math.hypot( a.x - vehicle.pos.x, a.z - vehicle.pos.z ) - Math.hypot( b.x - vehicle.pos.x, b.z - vehicle.pos.z ) )[ 0 ] || CHARGERS[ 0 ];
		openIntro( { k: 'charge', kind: t( 'Avastused' ), title: t( 'Laadijad' ), text: t( 'Tallinna avalikud elektriautode laadijad õigete võrkude nimedega\nElektriautol on kütuse asemel aku, pidurdamine laeb seda natuke\nLaadimiseks peatu elektriautoga laadimiskohal\nMida võimsam laadija, seda kiiremini aku täitub\nUus laadija annab XP-d, täis aku +25 % XP viieks minutiks' ),
			stats: [ [ `${P.charge}/${P.chargeAll}`, t( 'leitud' ) ], [ '+25 %', t( 'XP 5 minutiks' ) ] ],
			marks: CHARGERS.map( q => mk( q.x, q.z, kindCol( 'charge', game.found.charge.has( q.k ) ), q === near ? t( 'START' ) : '', q === near ? 9 : 5, q === near ) ), go: () => { game.stop(); startGame(); game.goTo( near.s[ 0 ][ 0 ] - near.ux * ( near.d / 2 + 5 ), near.s[ 0 ][ 1 ] - near.uz * ( near.d / 2 + 5 ), Math.atan2( near.ux, near.uz ) ); } } );

	} );

	// Keila's and Paldiski's own tokens (badges.js TOWNS): the drive starts in the town
	TOWNS.forEach( ( T, i ) => row( t( T.title ), `${P.towns[ i ]}/${T.n}`, specOf( T.car ).name, () => { const at = T.id === 'keila' ? [ - 17615.2, 14498 ] : [ - 38951.5, 9780.5 ]; openIntro( { k: 'token', kind: t( 'Avastused' ), title: t( T.title ),
		text: t( T.id === 'keila' ? 'Kümme Keila vapiga märki: kuus linnas, neli linna ümber\nMärk ilmub minikaardile umbes 300 m pealt\nSõida märgist läbi, et see kokku korjata\n10 märki: Opel Omega 3000' : 'Kümme Paldiski vapiga märki: kuus linnas, neli linna ümber\nMärk ilmub minikaardile umbes 300 m pealt\nSõida märgist läbi, et see kokku korjata\n10 märki: Saab 900 Turbo' ),
		stats: [ [ `${P.towns[ i ]}/${T.n}`, t( 'leitud' ) ] ], marks: [ mk( at[ 0 ], at[ 1 ], '#ffb400', t( 'START' ), 8 ) ], go: () => { game.stop(); startGame(); game.goTo( at[ 0 ], at[ 1 ] ); } } ); } ) );

	// the car dealers (src/dealers.js): the brands' collection, the last row of Avastused
	row( t( 'Autoesindused' ), `${dealersSeen.size}/${DEALERS.length}`, Object.keys( DEALER_GIFTS ).map( b => `${b} ${brandCount( b ).join( '/' )}` ).join( ' | ' ), () => {

		const near = DEALERS.filter( q => ! dealersSeen.has( q.k ) ).sort( ( a, b ) => Math.hypot( a.x - vehicle.pos.x, a.z - vehicle.pos.z ) - Math.hypot( b.x - vehicle.pos.x, b.z - vehicle.pos.z ) )[ 0 ] || DEALERS[ 0 ];
		openIntro( { k: 'dealer', kind: t( 'Avastused' ), title: t( 'Autoesindused' ), text: t( 'Päris automargid päris kohtades: Tallinn, Peetri ja Laagri\nPeatu esinduse ukse ees, see läheb kirja\nKäi margi kõigis esindustes ja margi auto on sinu' ) + '\n' + Object.entries( DEALER_GIFTS ).map( ( [ b, c ] ) => `${b} ${brandCount( b ).join( '/' )}: ${specOf( c ).name}` ).join( ' | ' ) + '\n' + t( 'Hiina margid (BYD, GWM, Omoda, Jaecoo, Maxus): +%n XP' ).replace( '%n', DEALER_XP.china ),
			stats: [ [ `${dealersSeen.size}/${DEALERS.length}`, t( 'käidud' ) ], [ Object.keys( DEALER_GIFTS ).filter( b => brandCount( b )[ 0 ] === brandCount( b )[ 1 ] ).length + '/' + Object.keys( DEALER_GIFTS ).length, t( 'autot' ) ], [ chinaCount().join( '/' ), t( 'Hiina margid' ) ] ],
			marks: DEALERS.map( q => mk( q.x, q.z, kindCol( 'dealer', dealersSeen.has( q.k ) ), q === near ? t( 'START' ) : '', q === near ? 9 : 5, q === near ) ), go: () => { game.stop(); startGame(); toast( `${near.n}, ${near.addr}`, 4000 ); nav.setDest( { x: near.x, z: near.z, label: near.n } ); } } );

	} );

	// the drone (src/drone.js): one card, the landmarks on the map (grey once they are in a picture), board drone.fotod
	{

		const n = drone.found.size, N = DRONE_TARGETS.length;
		cats.drone.push( { title: t( 'Maamärgid pildile' ), right: `${n}/${N}`, sub: t( 'droon tõuseb auto katuselt' ), board: DRONE_BOARD, fn: () => openIntro( { k: 'drone', kind: t( 'Droon' ), title: t( 'Maamärgid pildile' ), board: DRONE_BOARD,
			text: t( 'Peata auto ja vajuta T: droon tõuseb katuselt\nLenda maamärgi juurde ja tee pilt, nii et see on kaadri keskel\nLevi kaob 300 m kaugusel autost, seega sõida enne lähemale\nAku kestab umbes kolm minutit ja laeb auto katusel\nF või sõidu pealt T: droon lendab autole järele ja filmib' ),
			stats: [ [ `${n}/${N}`, t( 'pildil' ) ], [ '300 m', t( 'levi' ) ], [ '3 min', t( 'aku' ) ] ],
			marks: DRONE_TARGETS.map( T => mk( T.x, T.z, kindCol( 'drone', drone.found.has( T.id ) ), '', 6 ) ), focus: [ 2400, - 900, 6800 ], go: () => { game.stop(); startGame(); droneWant = true; } } ) } );

	}

	// the rescue callouts (src/rescue.js): four of each with a board of their own, and random ones for XP. Until the player has been to the station, "start" puts them down the street from it
	{

		const go = ( site, f ) => () => { const Q = RESCUE[ site ]; game.stop(); startGame(); if ( rescue.book.found( site ) ) f(); else { game.goTo( Q.near.x, Q.near.z ); nav.setDest( { x: Q.gate.x, z: Q.gate.z, label: t( Q.name ) } ); toast( t( site === 'fire' ? 'Sõida päästekomando avatud uksest sisse' : 'Sõida kiirabi garaaži avatud uksest sisse' ), 6000 ); } };
		const text = { fire: 'Sõida depoost sündmuskohale, pea kinni ringis ja meeskond teeb töö ära\nPaagis loksub vesi ja auto on kõrge: kiires kurvis läheb ümber\nIga kolks lisab 3 sekundit, ümberminek 6\nPunane tuli ja vastassuund on lubatud\n%k: sireen, %j: järgmine toon, %l: pasun', med: 'Sõida patsiendini, pea kinni ringis ja vii ta lähimasse haiglasse\nHaigla poole loevad ka järsud kurvid ja pidurdused: patsiendi seisund langeb\nPuuduv seisund lisab lõpus sekundeid, nulli jõudes on väljakutse kaotatud\nIga kolks lisab 3 sekundit\n%k: sireen, %j: järgmine toon, %l: pasun' };
		const words = s => t( text[ s ] ).replace( '%k', loadScreen.names( 'horn' ) ).replace( '%j', loadScreen.names( 'hop' ) ).replace( '%l', loadScreen.names( 'airhorn' ) );
		const card = J => { const Q = RESCUE[ J.site ], id = rescueBoard( J ), B = game.best( id ), h = J.site === 'med' ? hospitalFor( J.x, J.z ) : null, open = rescue.book.found( J.site ), km = Math.hypot( J.x - Q.bay.x, J.z - Q.bay.z ) + ( h ? Math.hypot( h.x - J.x, h.z - J.z ) : 0 );
			cats.resc.push( { title: t( J.name ), right: B ? fmtTime( B.t ) : '-:--', sub: `${t( J.site === 'fire' ? 'Päästeauto' : 'Kiirabi' )} | ${J.street}`, board: id, site: J.site, fn: () => openIntro( { k: J.site, kind: t( J.site === 'fire' ? 'Päästeauto' : 'Kiirabi' ), title: `${t( J.name )} | ${J.street}`, board: id, text: ( open ? '' : t( J.site === 'fire' ? 'Avaneb, kui sõidad Lilleküla komando garaaži' : 'Avaneb, kui sõidad Retke tee 1 garaaži' ) + '\n' ) + words( J.site ),
				stats: [ [ B ? fmtTime( B.t ) : '-', t( 'rekord' ) ], [ ( km / 1000 ).toFixed( 1 ).replace( '.', getLang() === 'en' ? '.' : ',' ) + ' km', t( 'linnulennult' ) ], [ `${Math.min( rescue.book.done( J.site ), RESCUE_CARS[ Q.car ].n )}/${RESCUE_CARS[ Q.car ].n}`, t( 'auto garaaži' ) ] ],
				marks: [ mk( Q.bay.x, Q.bay.z, '#3ecf6a', t( 'START' ), 10, true ), mk( J.x, J.z, kindCol( J.site ), t( J.site === 'fire' ? 'Sündmus' : 'Patsient' ), 10, true ), ...( h ? [ mk( h.x, h.z, '#e0442e', t( 'Haigla' ), 9, true ) ] : [] ) ], go: go( J.site, () => rescue.start( J ) ) } ) } ); };
		RESCUE_JOBS.forEach( card );
		for ( const site of [ 'fire', 'med' ] ) { const Q = RESCUE[ site ]; cats.resc.push( { title: t( site === 'fire' ? 'Juhuslik tulekahju' : 'Juhuslik patsient' ), right: String( rescue.book.done( site ) ), sub: `${t( site === 'fire' ? 'Päästeauto' : 'Kiirabi' )} | ${t( 'iga kord uus koht' )}`, board: '', site, fn: () => openIntro( { k: site, kind: t( site === 'fire' ? 'Päästeauto' : 'Kiirabi' ), title: t( site === 'fire' ? 'Juhuslik tulekahju' : 'Juhuslik patsient' ), text: words( site ),
			stats: [ [ String( rescue.book.done( site ) ), t( 'lahendatud' ) ], [ '60-260', 'XP' ] ], marks: [ mk( Q.bay.x, Q.bay.z, '#3ecf6a', t( 'START' ), 10, true ) ], focus: [ Q.bay.x, Q.bay.z, 4200 ], go: go( site, () => rescue.random( site ).then( j => { if ( ! game.run ) rescue.start( j ); } ) ) } ) } ); }

	}

	// the drag race in Rocca al Mare's car park (src/drag.js, modes.js startDrag): board drag.rocca
	{

		const B = game.best( DRAG_BOARD ), a = dragAt( DRAG_START, DRAG_MID ), b = dragAt( DRAG_START + DRAG_DIST, DRAG_MID ), m = dragAt( DRAG_START + DRAG_DIST / 2, DRAG_MID );
		cats.drag.push( { title: 'Rocca al Mare', right: B ? fmtDrag( B.t ) : '-', sub: `201 m | ${t( 'keskuse parkla' )}`, board: DRAG_BOARD, fn: () => openIntro( { k: 'drag', kind: t( 'Kiirendus' ), title: 'Rocca al Mare', board: DRAG_BOARD, rival: true,
			text: t( 'Stardis hoia gaasiga pöörded rohelises\nRoheline tuli: pane 1. käik sisse (käik üles), varem on valestart\nAeg läheb käima rohelisest tulest\nVaheta iga käik rohelises tsoonis\nKummitus sõidab kõrvalrajal' ),
			stats: [ [ B ? fmtDrag( B.t ) : '-', t( 'rekord' ) ], [ '201 m', t( 'distants' ) ], [ t( 'Manuaal' ), t( 'käigukast' ) ] ], marks: [ mk( ...a, '#3ecf6a', t( 'START' ), 9, true ), mk( ...b, '#e0442e', t( 'FINIŠ' ), 8, true ) ], focus: [ m[ 0 ], m[ 1 ], 230 ],
			go: () => { if ( ! canDrag( specOf( S.car ) ) ) { toast( t( 'Sellel autol pole käike. Vali kiirenduseks teine auto.' ), 5000 ); return; } game.stop(); startGame(); game.startDrag(); } } ) } );

	}

	// the 4x4 trail up Vanaka (src/offroad.js): board off.vanaka. Any 4x4 may drive it; a player in a road car gets the Defender for it. Motorcycles have a
	// board of their own (off.vanaka-moto): a 300 is up there in half a Defender's time
	{

		const B = game.best( OFF_BOARD );
		cats.off.push( { title: 'Vanakas', right: B ? fmtTime( B.t ) : '-', sub: `360 m | ${t( 'Nõmme ja Mustamäe mets' )}`, board: OFF_BOARD, fn: () => openIntro( { k: 'off', kind: t( 'Maastik' ), title: 'Vanakas', board: OFF_BOARD,
			text: t( 'Lase rehvirõhk umbes 1 bar peale: pehme rehv kannab liival ja haarab kividest\nAeglusti ja difrilukud lülituvad ise\nSõida läbi vee, muda ja kivide liivamäe otsa\nAeg jookseb esimesest väravast viimaseni\nKinni jäid? Nupp Tagasi teele viib viimase värava juurde, kell käib edasi' ),
			stats: [ [ B ? fmtTime( B.t ) : '-', t( 'rekord' ) ], [ '360 m', t( 'distants' ) ], [ '30 m', t( 'tõus' ) ] ], marks: [ mk( OFF_START[ 0 ], OFF_START[ 1 ], '#3ecf6a', t( 'START' ), 9, true ), mk( ...OFF_END, '#e0442e', t( 'FINIŠ' ), 8, true ) ], focus: [ ...OFF_AT, 420 ],
			go: () => { game.stop(); startGame(); offStart( 'defender' ); } } ) } );
		const M = game.best( OFF_MOTO );
		cats.off.push( { title: t( 'Vanakas enduroga' ), right: M ? fmtTime( M.t ) : '-', sub: `360 m | ${t( 'mootorratas' )}`, board: OFF_MOTO, fn: () => openIntro( { k: 'off', kind: t( 'Maastik' ), title: t( 'Vanakas enduroga' ), board: OFF_MOTO,
			text: t( 'Ratas püsib ise püsti: sina annad gaasi ja suuna\nVõta hoogu: aeglaselt jääd kividesse ja vette kinni\nVasak kang alla: keha taha ja esiratas tõuseb, üles: keha ette. Klaviatuuril tõstab esiratta nitronupp\nPidur on esipidur, käsipidur tagapidur. Seistes pidurit hoides lükkad ratast jalgadega tagasi\nPuu otsa sõites kukud, siis tõused ise üles ja kell käib edasi' ),
			stats: [ [ M ? fmtTime( M.t ) : '-', t( 'rekord' ) ], [ '360 m', t( 'distants' ) ], [ '30 m', t( 'tõus' ) ] ], marks: [ mk( OFF_START[ 0 ], OFF_START[ 1 ], '#3ecf6a', t( 'START' ), 9, true ), mk( ...OFF_END, '#e0442e', t( 'FINIŠ' ), 8, true ) ], focus: [ ...OFF_AT, 420 ],
			go: () => { game.stop(); startGame(); offStart( 'ktm300' ); } } ) } );

	}

	// car football in A. Le Coq Arena (src/football.js, modes.js startFootball): board fb.alecoq
	{

		const FB = game.fbBest, st = football.start(), pl = football.pillar, gt = football.gate();
		cats.fb.push( { title: 'A. Le Coq Arena', right: FB ? String( FB.v ) : '-', sub: `${Math.round( FB_SECS / 60 )} min | ${t( 'löö autoga palli väravasse' )}`, board: 'fb.alecoq', fn: () => openIntro( { k: 'fb', kind: t( 'Jalgpall' ), title: 'A. Le Coq Arena', board: 'fb.alecoq',
			text: t( 'Üksi: 2 minutit, löö pall väravasse nii mitu korda kui jõuad, mõlemad väravad loevad\nLive linnas: kui teine sõitja tuleb sambasse, algab 3-minutiline mäng, Kodu Külaliste vastu\nOma värav on sinu tiimi värvi, löö vastase omasse\nPärast väravat tuleb pall keskringi tagasi\nAreenile saab sisse kirdenurgast' ),
			stats: [ [ FB ? String( FB.v ) : '-', t( 'rekord' ) ], [ Math.round( FB_SECS / 60 ) + ' min', t( 'aega' ) ], [ '105 × 68 m', t( 'väljak' ) ] ], marks: [ mk( st.x, st.z, '#3ecf6a', t( 'START' ), 9, true ), mk( gt.x, gt.z, '#ffb400', t( 'Sissesõit' ), 8, true ) ], focus: [ pl.x, pl.z, 420 ], go: () => { game.stop(); startGame(); game.startFootball(); } } ) } );
		cats.fb.push( { title: t( 'Linna väljakud' ), right: String( PITCHES.length ), sub: t( 'Igal väljakul on pall: löö niisama' ), board: '', fn: () => openIntro( { k: 'fb', kind: t( 'Jalgpall' ), title: t( 'Linna väljakud' ),
			text: t( 'Igal Tallinna jalgpalliväljakul on väravad ja pall\nSõida väljakule ja löö: aega ega punkte ei loeta\nVäljakult kaugele veerenud pall tuleb keskele tagasi\nJooned on seal, kus need on päriselt maha joonistatud' ),
			stats: [ [ String( PITCHES.length ), t( 'väljakut' ) ], [ String( PITCHES.filter( P => P.m ).length ), t( 'joontega' ) ] ], marks: PITCHES.map( P => mk( P.x, P.z, '#c8f03c', '', 5 ) ), go: () => { game.stop(); startGame(); game.goTo( gt.x, gt.z, gt.yaw ); } } ) } );

	}

	return cats;

}

// ---------- the list ----------
function evItems( cat ) {

	if ( cat === 'polt' || cat === 'patrol' ) return []; // Polt's and Kaardipatrull's pages are their landings alone (modeLanding)
	if ( cat === 'free' || cat === 'live' ) {

		// Live linn (15 Dec 2026, Martin: "the same as the mockup, the room and the players in it"): the rooms on the left
		// (GET /api/live/who: each room's head count and its signed-in drivers), the chosen room's drivers in the middle
		const R = liveWho.rooms && liveWho.rooms.length ? liveWho.rooms : [ { id: 'r1', n: 0, cap: 64, players: [] } ];
		const out = [ { head: t( 'Ruumid' ) } ];
		for ( const r of R ) {

			const ds = [ ...new Set( r.players.map( q => career.districtOf( q.x, q.z ) ) ) ].slice( 0, 2 );
			const sub = ( ds.length ? ds.join( ', ' ) : r.n ? t( 'Külalised sõidavad' ) : t( 'Tühi, liitu esimesena' ) ) + ( live.room === r.id && live.state === 'on' ? ' | ' + t( 'Sina oled siin' ) : '' );
			out.push( { key: 'live:' + r.id, title: roomName( r.id ), right: `${r.n}/${r.cap || 64}`, sub, thumb: DISC_ICON.free, board: '', pic: menuImg( 'k/live' ), fn: () => openLiveRoom( r ) } );

		}
		out.push( { note: t( 'Ruumid täituvad automaatselt. Kui ruum on täis, avaneb uus.' ) } );
		return out;

	}
	if ( cat === 'bench' ) {

		// one row per graphics level, the heaviest first; the level this device runs on is marked
		// (24 Dec 2026: two drives, the long one first; each keeps its own results: benchStore)
		const out = [];
		for ( const [ rid, pre, head ] of [ [ 'city', 'c', 'Läbi linna, 4:50' ], [ 'sopruse', '', 'Sõpruse pst, 1:30' ] ] ) {

			const B = store.get( benchStore( 'bench', rid ), {} ), ver = BENCH_ROUTES[ rid ].ver;
			out.push( { head: t( head ) } );
			for ( let i = TIERS.length - 1; i >= 0; i -- ) {

				if ( TIERS[ i ].ultra && isTouch ) continue; // Ultra is for computers

				const mine = B[ i ] && B[ i ].ver === ver ? B[ i ] : null;
				out.push( { key: 'bench:' + pre + i, title: t( TIER_NAMES[ i ] ), right: mine ? fmtPts( mine.pts ) : '', sub: ( i === S.detail ? t( 'Sinu seadme level' ) + ' | ' : '' ) + ( mine ? `${mine.avg.toFixed( 0 )} FPS, 1% low ${mine.low.toFixed( 0 )}` : t( 'Mõõtmata' ) ), thumb: BENCH_ICON, board: '', pic: menuImg( 'k/sprint' ), fn: () => openBench( i, rid ) } );

			}

		}
		out.push( { note: t( 'Test lukustab leveli ja eraldusvõime, et seadmeid saaks omavahel võrrelda.' ) } );
		return out;

	}
	const d = game.data, C = evCatalog()[ cat ], out = [];
	const P = game.progress();
	const add = ( it, i, thumb, board, extra = {} ) => out.push( { ...it, key: cat + ':' + i, thumb, board, ...extra } );
	if ( cat === 'circuit' || cat === 'gym' ) {

		// circuits and gymkhana courses are both tracks (keys 'circuit:<track index>'); each discipline lists its own
		evCatalog().circuit.forEach( ( it, i ) => { const T = d.tracks[ i ]; if ( !! T.gym === ( cat === 'gym' ) ) out.push( { ...it, key: 'circuit:' + i, thumb: pathThumb( T.pts ), board: T.id } ); } );

	} else if ( cat === 'sprint' ) C.forEach( ( it, i ) => add( it, i, sprintThumb( d.sprints[ i ] ), d.sprints[ i ].id || 'sprint.' + i ) );
	else if ( cat === 'drift' ) { C.forEach( ( it, i ) => add( it, i, ICON.zone, 'zone.dz.' + d.zones[ i ].id ) ); }
	else if ( cat === 'resc' ) C.forEach( ( it, i ) => add( it, i, kindIcon( it.site ), it.board ) );
	else if ( cat === 'fb' || cat === 'drag' || cat === 'drone' || cat === 'off' ) C.forEach( ( it, i ) => add( it, i, kindIcon( cat ), it.board ) );
	else if ( cat === 'jump' ) C.forEach( ( it, i ) => add( it, i, ICON.jump, it.board || ( i === 2 ? 'jump.nomme' : 'jump.dist' ) ) );
	else C.forEach( ( it, i ) => add( it, i, [ ICON.cam, ICON.view, ICON.fuel, ICON.token, ICON.wash, kindIcon( 'charge' ) ][ i ] || ICON.view, i === 0 ? 'speed' : i === 4 ? COIN_BOARD : '' ) );
	return out;

}

// Polt on Sõida (Martin, 14 Dec 2026: "Polt should be on the Sõida page too"): the firm's page with the food places on the map;
// starting puts the car by the nearest food place with its order as the goal (career.pickup), the shift begins when you stop there
function openPolt( page ) {

	const I = career.poltInfo(), p = vehicle.pos, eur = v => v.toFixed( 2 ).replace( '.', getLang() === 'en' ? '.' : ',' ) + ' €';
	const near = [ ...career.food ].sort( ( a, b ) => Math.hypot( a.x - p.x, a.z - p.z ) - Math.hypot( b.x - p.x, b.z - p.z ) )[ 0 ];
	if ( ! near ) return;
	if ( page ) openDetail(); // on a phone the detail pane is a page of its own (the landing's "Alusta vahetust" opens it)
	openIntro( { k: 'courier', kind: 'Polt', title: 'Polt | ' + I.slogan, board: 'polt.shift', boards: [ [ 'polt.shift', 'Parim vahetus' ], [ 'polt.eur', 'Teenitud kokku' ], [ 'courier', 'Reiting' ] ],
		text: t( 'Peatu söögikoha ees ja võta tellimus peale\nVii see kliendile enne, kui toit jahtub\nHüpped, kokkupõrked ja järsud pidurdused võtavad tärne\nTasu: põhitasu + kilomeetrid + jootraha tärnide järgi\nJärjest tehtud tellimused kasvatavad vahetuse boonust' ),
		day: { ...I.day, note: I.day.eur ? `${eur( I.day.p )} / ${eur( I.day.goal )}` : `${I.day.p} / ${I.day.goal}` }, cta: t( 'Alusta vahetust' ),
		stats: [ [ I.level, t( 'Kulleri level' ) ], [ I.rated ? I.rate.toFixed( 2 ).replace( '.', ',' ) + ' ★' : '–', t( 'Reiting' ) ], [ String( I.n ), t( 'Tellimusi' ) ], [ eur( I.eur ), t( 'Teenitud' ) ] ],
		marks: career.food.map( f => mk( f.x, f.z, f === near ? '#ff7a1a' : '#c96a2a', f === near ? t( 'START' ) : '', f === near ? 9 : 5, f === near ) ),
		go: () => { game.stop(); startGame(); travelPic = 'polt'; game.goTo( near.x, near.z ); career.startShiftAt( near ); } } );

}

// The disciplines: picture tiles across the top of Sõida (free roam first, it starts at once), each with how far you are in it.
const DISC_ICON = { free: SVG( '<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="4.5"/><path d="M24 28.5V41M19.8 22.5 8.5 19M28.2 22.5 39.5 19"/>' ), gym: SVG( '<path d="M19 9h10l8 27H11zM15.5 21h17M13 30h22M6 40h36"/>' ) };
// the colour of each discipline (src/kinds.js); jumps have no pillar and keep the plain look
const BENCH_ICON = SVG( '<path d="M7 35a17 17 0 1 1 34 0"/><path d="M24 35l9-13"/><circle cx="24" cy="35" r="2.6"/><path d="M12 35h3M33 35h3M24 18v3"/>' );
const fmtPts = v => String( Math.round( v ) ).replace( /\B(?=(\d{3})+$)/g, ' ' ) + ' p';
const DISC_KIND = { resc: 'fire', circuit: 'circuit', gym: 'gym', sprint: 'sprint', drift: 'drift', find: 'view', fb: 'fb', drag: 'drag', drone: 'drone', off: 'off' };
function buildEvTabs() {

	const tabs = $( 'ev-tabs' ), d = game.data, P = game.progress();
	tabs.innerHTML = '';
	const drivenT = gym => d.tracks.filter( T => !! T.gym === gym && ( game.best( T.id ) || game.best( T.id + '.r' ) ) ).length, allT = gym => d.tracks.filter( T => !! T.gym === gym ).length;
	const J = game.jumpBest || {};
	const sub = {
		circuit: `${drivenT( false )} / ${allT( false )} ${t( 'sõidetud' )}`, gym: `${drivenT( true )} / ${allT( true )} ${t( 'sõidetud' )}`,
		sprint: `${d.sprints.filter( ( q, i ) => game.best( q.id || 'sprint.' + i ) ).length} / ${d.sprints.length} ${t( 'sõidetud' )}`,
		drift: `${P.zones} / ${P.zonesAll} ${t( 'väljakut' )}`, fb: game.fbBest ? `${t( 'Rekord' )} ${game.fbBest.v} ${t( 'väravat' )}` : t( 'A. Le Coq Arena ja linna väljakud' ), drag: game.best( DRAG_BOARD ) ? `${t( 'Rekord' )} ${fmtDrag( game.best( DRAG_BOARD ).t )}` : t( 'Rocca al Mare, 201 m' ), drone: `${drone.found.size} / ${DRONE_TARGETS.length} ${t( 'maamärki pildil' )}`, jump: J.dist ? `${t( 'Parim' )} ${J.dist.v.toFixed( 1 ).replace( '.', ',' )} m` : t( 'Rekordit pole' ),
		off: game.best( OFF_BOARD ) ? `${t( 'Rekord' )} ${fmtTime( game.best( OFF_BOARD ).t )}` : t( 'Liivamägi Vanakas, 360 m' ),
		resc: `${rescue.book.done( 'fire' ) + rescue.book.done( 'med' )} ${t( 'lahendatud' )}`,
		find: `${P.tokens + P.views + P.cams + P.fuel + P.wash + P.charge} / ${P.tokensAll + P.viewsAll + P.camsAll + P.fuelAll + P.washAll + P.chargeAll} ${t( 'leitud' )}`,
	};
	// v3: a compact chip, the count in the corner (the long line stays for the tooltip and the phone layout)
	const num = {
		circuit: `${drivenT( false )}/${allT( false )}`, gym: `${drivenT( true )}/${allT( true )}`,
		sprint: `${d.sprints.filter( ( q, i ) => game.best( q.id || 'sprint.' + i ) ).length}/${d.sprints.length}`,
		drift: `${P.zones}/${P.zonesAll}`, fb: game.fbBest ? String( game.fbBest.v ) : '–', drag: game.best( DRAG_BOARD ) ? fmtDrag( game.best( DRAG_BOARD ).t ) : '–', drone: `${drone.found.size}/${DRONE_TARGETS.length}`, jump: J.dist ? `${J.dist.v.toFixed( 1 ).replace( '.', ',' )} m` : '–',
		off: game.best( OFF_BOARD ) ? fmtTime( game.best( OFF_BOARD ).t ) : '–',
		resc: `${RESCUE_JOBS.filter( j => game.best( rescueBoard( j ) ) ).length}/${RESCUE_JOBS.length}`,
		find: `${P.tokens + P.views + P.cams + P.fuel + P.wash + P.charge}/${P.tokensAll + P.viewsAll + P.camsAll + P.fuelAll + P.washAll + P.chargeAll}`,
	};
	const tile = ( icon, name, line, n ) => { const b = document.createElement( 'button' ); b.className = 'disc nav'; b.innerHTML = `<span class="ic">${icon}</span><b></b><em></em><small></small><span class="dimg"></span>`; b.children[ 1 ].textContent = name; b.children[ 2 ].textContent = n || ''; b.children[ 3 ].textContent = line; b.title = line; tabs.append( b ); return b; };
	tile( DISC_ICON.free, t( 'Live linn' ), t( 'Teised sõitjad samas Tallinnas' ), '' ).onclick = () => openRaceMode( 'live', true );
	// menu v4 (14 Dec 2026): every discipline carries a stylised frame from the game, grey until picked or focused (discImages)
	for ( const [ id, name ] of EV_CATS ) {

		const b = tile( { circuit: GICON.circuit, sprint: GICON.sprint, drift: ICON.zone, gym: DISC_ICON.gym, jump: ICON.jump, fb: kindIcon( 'fb' ), drag: kindIcon( 'drag' ), drone: kindIcon( 'drone' ), off: kindIcon( 'off' ), resc: kindIcon( 'fire' ), find: ICON.view }[ id ], t( name ), sub[ id ], num[ id ] );
		b.classList.add( 'tab' ); b.setAttribute( 'role', 'tab' ); b.dataset.t = id;
		if ( DISC_KIND[ id ] ) b.dataset.k = DISC_KIND[ id ];
		b.setAttribute( 'aria-selected', id === evCat );
		b.onclick = () => { evCat = id; store.set( 'evcat', id ); for ( const x of tabs.children ) if ( x.dataset.t ) x.setAttribute( 'aria-selected', x === b ); renderEvList( false ); };

	}

	// Polt, the courier firm (career.js): not a list of events, its tile opens the firm's page and "start" drops you by a food place
	{

		const I = career.poltInfo(), b = tile( kindIcon( 'courier' ), 'Polt', I.rated ? `${I.level} | ${I.rate.toFixed( 1 ).replace( '.', ',' )} ★` : t( 'Hakka kulleriks' ), I.n ? String( I.n ) : '' );
		b.dataset.k = 'courier'; b.classList.add( 'tab' ); b.setAttribute( 'role', 'tab' ); b.dataset.t = 'polt'; b.setAttribute( 'aria-selected', evCat === 'polt' );
		b.onclick = () => { evCat = 'polt'; store.set( 'evcat', 'polt' ); for ( const x of tabs.children ) if ( x.dataset.t ) x.setAttribute( 'aria-selected', x === b ); renderEvList( false ); };

	}
	// the benchmark: a tab like Polt's, its rows are the graphics levels (Martin's account only: benchOpen)
	if ( benchOpen() ) {

		const B = store.get( 'bench', {} ), best = Object.values( B ).filter( r => r && r.ver === BENCH_VER ).sort( ( a, b ) => b.pts - a.pts )[ 0 ];
		const b = tile( BENCH_ICON, t( 'Jõudlustest' ), best ? fmtPts( best.pts ) : t( 'Mõõda oma seadet' ), '' );
		b.classList.add( 'tab' ); b.setAttribute( 'role', 'tab' ); b.dataset.t = 'bench'; b.setAttribute( 'aria-selected', evCat === 'bench' );
		b.onclick = () => { evCat = 'bench'; store.set( 'evcat', 'bench' ); for ( const x of tabs.children ) if ( x.dataset.t ) x.setAttribute( 'aria-selected', x === b ); renderEvList( false ); };

	}

	discImages( tabs );

}

const roomName = id => 'Tallinn ' + String( id || 'r1' ).slice( 1 );
let livePlace = - 1; // the Live linn page's start place: -1 where the car is now, else PLACES[ i ]
function openLiveRoom( r ) {

	const W = r.players || [], dots = W.map( q => mk( q.x, q.z, '#3fd0ff', q.u, 6, true ) );
	// the start places as small grey pins under the drivers, so the map shows the city even when the room is empty
	for ( const p of PLACES ) { const v = placeVec( p ); dots.unshift( mk( v.x, v.z, '#8d93a3', W.length ? '' : t( p.name ), 3 ) ); }
	// a driver's row: drive to them (their room, a start next to them)
	const toThem = q => { track( 'live', 'goto', r.id ); live.join( r.id ); game.stop(); startGame(); game.goTo( q.x, q.z ); };
	const join = () => { live.join( r.id ); if ( livePlace >= 0 ) { const p = livePlace; livePlace = - 1; game.stop(); goPlace( p ); } startGame(); }; // (a picked place counts once: next time it is where you were again)
	openIntro( { k: 'free', kind: t( 'Live linn' ), title: t( 'Ruumis praegu' ) + ' | ' + roomName( r.id ), text: '',
		marks: dots, cta: t( 'Liitu linnaga' ), place: true, go: join,
		table: ( tab, side ) => {

			const sheet = mkEl( 'div', 'lbtab lvtab' ); tab.append( sheet );
			const head = mkEl( 'div', 'lbtab-h' );
			for ( const h of [ '#', t( 'Sõitja' ), t( 'Level' ), t( 'Auto' ), t( 'Asukoht' ) ] ) head.append( mkEl( 'span', '', h ) );
			sheet.append( head );
			const L = [ ...W ].sort( ( a, b ) => ( b.lv || 0 ) - ( a.lv || 0 ) );
			if ( ! L.length ) sheet.append( mkEl( 'div', 'lbnote', r.n ? t( 'Siin sõidavad praegu külalised. Sisseloginud sõitjad on nimega.' ) : t( 'Ruumis pole praegu kedagi. Liitu ja oled esimene.' ) ) );
			L.forEach( ( q, i ) => {

				const b = mkEl( 'button', 'lbr nav' + ( q.u === account.user ? ' mine' : '' ) );
				b.append( mkEl( 'i', '', i + 1 ), mkEl( 'b', '', q.u ), mkEl( 'u', '', q.lv || '–' ), carCell( q.car, q.pi ), mkEl( 'em', '', career.districtOf( q.x, q.z ) ) );
				b.title = t( 'Sõida tema juurde' );
				b.onclick = () => { if ( q.u !== account.user ) toThem( q ); };
				sheet.append( b );

			} );
			const all = mkEl( 'button', 'lbnote lball nav', t( 'Kogu edetabel' ) + ' ›' ); all.onclick = () => showView( 'boards' ); tab.append( all );
			// the side: who you are in the city, and the invite link of this room
			const card = mkEl( 'div', 'lbme ui-tile' );
			card.append( mkEl( 'span', 'ui-label', t( 'Sina linnas' ) ) );
			const big = mkEl( 'div', 'big' ); big.append( mkEl( 'b', '', `${r.n}/${r.cap || 64}` ), mkEl( 'span', '', roomName( r.id ) ) ); card.append( big );
			card.append( mkEl( 'p', '', account.user ? t( 'Teised näevad sind nime ja embleemiga. Kliki sõitjal, et sõita tema juurde.' ) : t( 'Külalisena näed teisi, aga sind ei näe keegi. Logi sisse, et olla linnas nähtav.' ) ) );
			const a = mkEl( 'button', 'ui-btn nav', account.user ? t( 'Kutsu sõber siia' ) : t( 'Logi sisse' ) );
			a.onclick = () => { if ( ! account.user ) return openSignAsk(); const u = location.origin + '/?room=' + r.id; ( navigator.clipboard ? navigator.clipboard.writeText( u ) : Promise.reject() ).then( () => toast( t( 'Link kopeeritud' ) ) ).catch( () => toast( u ) ); };
			card.append( a ); side.append( card );

		} } );

}
function buildModeList( focusSel ) {

	if ( ! game.data ) return;
	buildEvTabs();
	renderEvList( focusSel );

}

// the kind (colour) of an event card: its discipline; under Avastused each row its own (cameras, viewpoints, fuel, badges)
function evKindOf( it ) {

	const [ cat, i ] = it.key.split( ':' );
	if ( cat === 'circuit' ) { const T = game.data.tracks[ + i ]; return T && T.gym ? 'gym' : 'circuit'; }
	if ( cat === 'resc' ) return + i < RESCUE_JOBS.length ? RESCUE_JOBS[ + i ].site : + i === RESCUE_JOBS.length ? 'fire' : 'med';
	if ( cat === 'find' ) return [ null, 'view', 'fuel', 'token', 'wash', 'charge', 'token', 'token', 'dealer' ][ + i ] || null;
	return DISC_KIND[ cat ] || null;

}

// ---------- mode landing pages (Martin, 14 Dec 2026: "every game mode its own mini landing page in the main menu") ----------
// The top of a discipline's list: what it is in a line and three points, your numbers, and the discipline's own leaderboard
// (podiumBoard). Circuits, gymkhana, sprints, drift and jumps rank by points over all their boards (GET /api/group, the
// overall scoring: 25, 18, 15 ... for every top ten place); Avastused shows the overall standings. Polt has a page of its own
// (poltLanding): the firm's recruiting banner, your courier profile, the day's challenge and its three boards on tabs.
const MODE_PAGE = {
	circuit: { line: 'Päris tänavad, suletud ring. Sõida ringe nii kaua kui jaksad.', pts: 'Parim ringiaeg läheb raja edetabelisse\nKummitus näitab vahet rivaaliga\nStardis hoia pöörded rohelises: ideaalne start annab XP-d\nEdetabel: punktid iga raja esikümne eest' },
	gym: { line: 'Koonuste vahelt, tagurpidi ja ümber posti. Täpsus enne kiirust.', pts: 'Iga koonus maksab lisaaega\nVale külg või vahelejäänud värav: trahv\nStardis hoia pöörded rohelises: ideaalne start annab XP-d\nEdetabel: punktid iga raja esikümne eest' },
	sprint: { line: 'Punktist punkti läbi linna. Tee vali ise.', pts: 'Kiireim aeg finišini võidab\nOtseteed on lubatud\nStardis hoia pöörded rohelises: ideaalne start annab XP-d\nEdetabel: punktid iga sprindi esikümne eest' },
	drag: { line: 'Kaheksandik miili sirget, ainult manuaalkastiga.', pts: 'Iga käik õigel hetkel: roheline tsoon annab aega juurde\nEnne rohelist tuld liikuda ei tohi\nKummitus sõidab kõrvalrajal' },
	off: { line: 'Maasturiga läbi metsa ja liivamäe otsa.', pts: 'Rehvirõhku muudad sõidu pealt: liival vähem, tänaval rohkem\nKivid, kännud, juured, muda ja koolmekoht\nTeeauto jääb esimese palgi taha\nEdetabel: kiireim aeg esimesest väravast viimaseni' },
	drone: { line: 'Lennuta drooni auto katuselt ja pildista Tallinna maamärke.', pts: 'Levi ulatub autost 300 meetrini\nAku kestab umbes kolm minutit, auto katusel laeb uuesti\nJärgne mulle: droon lendab sõitvale autole järele\nEdetabel: kes on pildile saanud kõige rohkem maamärke' },
	resc: { line: 'Päästeauto Lillekülast ja kiirabi Retke teelt: 112 helistas, sina sõidad.', pts: 'Avaneb, kui sõidad komando või kiirabi garaaži\nPäästeautos loksub 2800 liitrit vett: liiga kiire kurv paneb ümber\nKiirabis loeb haigla poole ka sõidu sujuvus\nEdetabel: punktid iga väljakutse esikümne eest' },
	drift: { line: 'Neli minutit, üks väljak, nii palju punkte kui saad.', pts: 'Ainult väljaku sees lõpetatud kombo läheb arvesse\nVäljakult välja sõit kaotab pooleli kombo\nEdetabel: punktid iga väljaku esikümne eest' },
	jump: { line: 'Trampliinid, künkad ja Nõmme suusahüppemägi.', pts: 'Pikim hüpe, kauem õhus, kõrgeim hüpe\nHarku stuntpargis iga hüpe eraldi\nEdetabel: punktid iga hüppe esikümne eest' },
	find: { line: 'Märgid, vaatekohad, tanklad, laadijad ja kiiruskaamerad üle linna.', pts: 'Leia kõik Tallinna märgid ja ava autod\nVaatekohad annavad XP-d\nEdetabel: üldarvestus' },
};
function disciplineBoards( cat ) {

	const d = game.data || { tracks: [], sprints: [], zones: [] };
	if ( cat === 'circuit' || cat === 'gym' ) return d.tracks.filter( T => !! T.gym === ( cat === 'gym' ) ).flatMap( T => [ T.id, T.id + '.r' ] );
	if ( cat === 'sprint' ) return d.sprints.map( ( q, i ) => q.id || 'sprint.' + i );
	if ( cat === 'drift' ) return [ 'drift', ...( d.zones || [] ).map( z => 'zone.dz.' + z.id ) ];
	if ( cat === 'fb' ) return [ 'fb.alecoq', 'fb.goals' ];
	if ( cat === 'drag' ) return [ DRAG_BOARD ];
	if ( cat === 'drone' ) return [ DRONE_BOARD ];
	if ( cat === 'off' ) return [ OFF_BOARD, OFF_MOTO ];
	if ( cat === 'resc' ) return RESCUE_JOBS.map( rescueBoard );
	if ( cat === 'jump' ) return [ 'jump.nomme', ...STREET_JUMPS.map( S => 'jump.street.' + S.id ), ...stuntpark.jumps.map( f => 'jump.harku.' + f.id ), 'jump.dist', 'jump.air', 'jump.h' ];
	return null;

}

const mkEl = ( tag, cls, txt ) => { const e = document.createElement( tag ); if ( cls ) e.className = cls; if ( txt != null ) e.textContent = txt; return e; };
let mlpGen = 0;
function modeLanding( cat ) {

	if ( cat === 'polt' ) return poltLanding();
	if ( cat === 'patrol' ) return patrolLanding();
	const M = MODE_PAGE[ cat ];
	if ( ! M ) return null;
	const name = t( ( EV_CATS.find( c => c[ 0 ] === cat ) || [ 0, cat ] )[ 1 ] ), k = DISC_KIND[ cat ];
	const sec = mkEl( 'section', 'mlp' ); if ( k ) sec.dataset.k = k;
	const hero = mkEl( 'div', 'mlp-hero' ), ic = mkEl( 'span', 'mlp-ic' );
	ic.innerHTML = { circuit: GICON.circuit, sprint: GICON.sprint, drift: ICON.zone, gym: DISC_ICON.gym, jump: ICON.jump, find: ICON.view }[ cat ] || ( KINDS[ cat ] ? kindIcon( cat ) : '' );
	const txt = mkEl( 'div', 'mlp-txt' );
	// menu v4: the mode's picture as a banner over the page, the name on it
	const pic = mkEl( 'div', 'mlp-pic' );
	if ( DISC_IMG[ cat ] ) pic.style.backgroundImage = `url(${menuImg( DISC_IMG[ cat ] )})`;
	pic.append( mkEl( 'span', 'ui-label', t( 'Mängumood' ) ), mkEl( 'h3', '', name ) );
	txt.append( mkEl( 'p', '', t( M.line ) ) );
	const ul = mkEl( 'ul', 'mlp-pts' ); for ( const x of t( M.pts ).split( '\n' ) ) ul.append( mkEl( 'li', '', x ) );
	txt.append( ul );
	hero.append( ic, txt );
	const side = mkEl( 'div', 'mlp-board' );
	side.append( mkEl( 'span', 'ui-label', cat === 'find' ? t( 'Üldarvestus' ) : t( 'Edetabel' ) + ' | ' + name ) );
	const box = mkEl( 'div' ); side.append( box );
	box.append( mkEl( 'div', 'lbnote', t( 'Laen edetabelit…' ) ) );
	sec.append( pic, hero, side );
	// the board after the cards are drawn (one request; the page does not wait for it)
	const gen = ++ mlpGen, ids = disciplineBoards( cat );
	const sub = r => `${r.wins} × 1. | ${r.podiums} × ${t( 'poodium' )}`;
	( ids ? account.group( ids ) : leadersNow().then( L => L && { rows: L.overall, me: L.myOverall } ) ).then( G => {

		if ( gen !== mlpGen ) return;
		box.innerHTML = '';
		if ( ! G ) { box.append( mkEl( 'div', 'lbnote', t( 'Edetabelit ei saanud laadida. Proovi hiljem uuesti.' ) ) ); return; }
		podiumBoard( box, { limit: 6, rows: ( G.rows || [] ).map( r => ( { rank: r.rank, username: r.username, value: r.pts + ' p', sub: sub( r ), mine: r.mine } ) ),
			me: G.me && { rank: G.me.rank, value: G.me.pts + ' p', sub: sub( G.me ) }, invite: { text: t( 'Sõida mõni rada esikümnesse ja saad punkte' ) } } );

	} );
	return sec;

}

// Polt's own page: a recruiting banner in the firm's colours ("come work for us, earn money"), your courier profile and the
// reward car, the day's challenge, and the leaderboard: "Teenitud kokku" first, the rating and the best shift on tabs
let poltTab = 'polt.eur';
const poltGo = () => { openPolt( false ); $( 'in-go' ).click(); };
function poltLanding() {

	const I = career.poltInfo(), eur = v => v.toFixed( 2 ).replace( '.', getLang() === 'en' ? '.' : ',' ) + ' €';
	const sec = mkEl( 'section', 'mlp polt-page' ); sec.dataset.k = 'courier';
	// the banner: the firm advertising itself, as if on a bus stop
	const ad = mkEl( 'div', 'polt-ad' ), at = mkEl( 'div', 'pa-txt' ), logo = mkEl( 'span', 'polt lg' );
	logo.innerHTML = 'p<i></i>lt';
	at.append( logo, mkEl( 'h3', '', t( 'Otsime kullereid!' ) ), mkEl( 'p', '', t( 'Tule tööle, teeni raha. Sina valid, millal sõidad.' ) ) );
	const pay = mkEl( 'div', 'pa-pay' );
	for ( const [ v, l ] of [ [ '2,50 €', t( 'iga tellimus' ) ], [ '0,90 €', t( 'iga km' ) ], [ '+3 €', t( 'jootraha' ) ] ] ) { const c = mkEl( 'span' ); c.append( mkEl( 'b', '', getLang() === 'en' ? v.replace( /(\d),(\d\d) €/, '€$1.$2' ).replace( '+3 €', '+€3' ) : v ), mkEl( 'small', '', l ) ); pay.append( c ); }
	at.append( pay );
	const go = mkEl( 'button', 'ui-btn primary nav', t( 'Alusta vahetust' ) ); go.onclick = poltGo;
	at.append( go );
	const car = mkEl( 'img', 'pa-car' ); car.src = './cars/golf4.webp'; car.alt = ''; car.loading = 'lazy';
	ad.append( at, car, mkEl( 'em', 'pa-slogan', I.slogan ) );
	// you as a courier: level, rating, orders, earned, the road to the next level and the Golf
	const me = mkEl( 'div', 'polt-me' ), stats = mkEl( 'div', 'polt-stats' );
	for ( const [ v, l ] of [ [ I.level, t( 'Kulleri level' ) ], [ I.rated ? I.rate.toFixed( 2 ).replace( '.', ',' ) + ' ★' : '–', t( 'Reiting' ) ], [ String( I.n ), t( 'Tellimusi' ) ], [ eur( I.eur ), t( 'Teenitud' ) ] ] ) { const c = mkEl( 'div' ); c.append( mkEl( 'b', '', v ), mkEl( 'small', '', l ) ); stats.append( c ); }
	me.append( stats );
	if ( I.next ) {

		const nx = mkEl( 'div', 'polt-next' ), bar = mkEl( 'div', 'ui-bar' ), f = mkEl( 'i' );
		f.style.width = Math.round( I.next.frac * 100 ) + '%'; bar.append( f );
		nx.append( mkEl( 'span', 'ui-label', `${t( 'Järgmine level' )}: ${I.next.name}` ), bar, mkEl( 'small', '', `${I.n} / ${I.next.n} ${t( 'tellimust' )}` + ( I.next.rate ? ` | ${t( 'reiting' )} ${I.next.rate.toFixed( 1 ).replace( '.', ',' )}` : '' ) + ( I.lvl < 3 ? ` | ${t( 'Polt Pro levelil avaneb Golf R32' )}` : '' ) ) );
		me.append( nx );

	}

	{

		const D = I.day, c = mkEl( 'div', 'in-day' + ( D.done ? ' done' : '' ) ), bar = mkEl( 'div', 'ui-bar' ), fill = mkEl( 'i' );
		fill.style.width = Math.round( Math.min( 1, D.p / D.goal ) * 100 ) + '%'; bar.append( fill );
		c.append( mkEl( 'span', 'ui-label', `${t( 'Tänane väljakutse' )} | +${D.xp} XP` ), mkEl( 'b', '', D.text ), bar, mkEl( 'small', '', D.done ? t( 'Tehtud' ) : D.eur ? `${eur( D.p )} / ${eur( D.goal )}` : `${D.p} / ${D.goal}` ) );
		me.append( c );

	}

	// the leaderboard: three boards on tabs
	const side = mkEl( 'div', 'mlp-board' ), tabs = mkEl( 'div', 'mlp-tabs' ), box = mkEl( 'div' );
	const TABS = [ [ 'polt.eur', 'Teenitud kokku' ], [ 'courier', 'Reiting' ], [ 'polt.shift', 'Parim vahetus' ] ];
	const load = id => {

		poltTab = id;
		for ( const b of tabs.children ) b.setAttribute( 'aria-pressed', b.dataset.id === id );
		box.innerHTML = ''; box.append( mkEl( 'div', 'lbnote', t( 'Laen edetabelit…' ) ) );
		const gen = ++ mlpGen, info = boardInfo( id );
		account.boardFull( id ).then( B => {

			if ( gen !== mlpGen ) return;
			box.innerHTML = '';
			if ( ! B ) { box.append( mkEl( 'div', 'lbnote', t( 'Edetabelit ei saanud laadida. Proovi hiljem uuesti.' ) ) ); return; }
			podiumBoard( box, { limit: 10, rows: B.rows.map( r => ( { rank: r.rank, username: r.username, value: info.fmt( r.v ), sub: carName( r.car ), mine: r.mine, fn: () => gotoBoard( id ) } ) ),
				me: B.me && { rank: B.me.rank, value: info.fmt( B.me.v ), sub: carName( B.me.car ) }, invite: { text: t( 'Tee esimene tellimus ja oled tabelis' ), cta: t( 'Alusta vahetust' ), go: poltGo } } );

		} );

	};
	for ( const [ id, l ] of TABS ) { const b = mkEl( 'button', 'nav', t( l ) ); b.dataset.id = id; b.onclick = () => load( id ); tabs.append( b ); }
	side.append( mkEl( 'span', 'ui-label', 'Polt | ' + t( 'Edetabel' ) ), tabs, box );
	sec.append( ad, me, side );
	load( poltTab );
	return sec;

}

function renderEvList( focusSel ) {

	if ( evCat === 'bench' && ! benchOpen() ) evCat = 'circuit';
	const el = $( 'ev-list' ), items = evItems( evCat );
	el.innerHTML = '';
	{ const L = evCat === 'polt' || evCat === 'patrol' ? modeLanding( evCat ) : null; if ( L ) el.append( L ); } // v4: the hero band (paintRaceHero) is every other page's landing
	if ( evCat === 'polt' ) { if ( ! isNarrow() ) openPolt( false ); if ( focusSel ) focusOn( el.querySelector( '.polt-ad .ui-btn' ) ); return; }
	if ( evCat === 'patrol' ) { if ( ! isNarrow() ) openPatrol( false ); if ( focusSel ) focusOn( el.querySelector( '.pt-go' ) ); return; }
	let pick = null, first = null;
	for ( const it of items ) {

		if ( it.head ) { const h = document.createElement( 'div' ); h.className = 'mhead'; h.textContent = it.head; el.append( h ); continue; }
		if ( it.note ) { el.append( mkEl( 'div', 'mnote', it.note ) ); continue; }
		const b = document.createElement( 'button' );
		b.className = 'ev nav'; b.dataset.key = it.key; b.dataset.board = it.board || '';
		{ const k = evKindOf( it ); if ( k ) b.dataset.k = k; }
		b.innerHTML = `<span class="thumb">${it.thumb}</span><b></b><em></em><small></small>`;
		b.children[ 1 ].textContent = it.title; b.children[ 2 ].textContent = it.right; b.children[ 3 ].textContent = it.sub;
		// variant C (15 Dec 2026): the event's picture in front, as on the boards' list; the right side is your place when you have one
		{ const im = document.createElement( 'img' ); im.className = 'lbpic'; im.alt = ''; im.loading = 'lazy'; im.src = it.pic || eventPic( it.board, evKindOf( it ) || ( evCat === 'gym' ? 'gym' : evCat ) ); b.prepend( im ); }
		b.onclick = () => { openDetail(); selectEvent( b, it ); focusOn( $( 'in-go' ) ); };
		b._peek = () => selectEvent( b, it );
		b._it = it;
		el.append( b );
		first = first || b;
		if ( it.key === evKey ) pick = b;

	}

	pick = pick || first;
	for ( const b of el.querySelectorAll( '.ev' ) ) b.setAttribute( 'aria-pressed', b === pick );
	if ( pick ) { evKey = pick._it.key; if ( ! isNarrow() ) pick._it.fn(); }
	if ( focusSel && pick ) focusOn( pick );
	paintRanks();

}

function selectEvent( row, it ) {

	for ( const r of $( 'ev-list' ).querySelectorAll( '.ev' ) ) r.setAttribute( 'aria-pressed', r === row );
	evKey = it.key;
	it.fn();

}

// your place on each board, next to the best time
async function paintRanks() {

	const L = await leadersNow();
	if ( ! L || menuView !== 'modes' ) return;
	for ( const b of $( 'ev-list' ).querySelectorAll( '.ev[data-board]' ) ) {

		const m = b.dataset.board && L.me && L.me[ b.dataset.board ];
		b.classList.toggle( 'mine', !! m );
		const old = b.querySelector( '.rk' ); if ( old ) old.remove();
		if ( m ) { const r = document.createElement( 'i' ); r.className = 'rk' + ( m.rank === 1 ? ' p1' : '' ); r.textContent = m.rank + '.'; b.querySelector( 'em' ).append( r ); }

	}

}

// ---------- account ----------
function refreshAccount( msg ) {

	devCheck();
	$( 'ac-out' ).style.display = account.user ? 'none' : '';
	$( 'ac-on' ).style.display = account.user ? '' : 'none';
	$( 'ac-name' ).textContent = account.user || '';
	// a new user name once a week (15 Dec 2026): the field and button wait until the week is over
	{ const at = account.renameAt, wait = at > Date.now();
		$( 'ac-rename' ).disabled = $( 'ac-rnok' ).disabled = wait;
		$( 'ac-rnnote' ).textContent = wait ? t( 'Kasutajanime saab uuesti vahetada' ) + ' ' + new Date( at ).toLocaleString( getLang() === 'en' ? 'en-GB' : 'et-EE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' } ) : t( 'Kasutajanime saab vahetada kord nädalas. Ajad ja rekordid jäävad sulle.' ); }
	$( 'ac-grow' ).hidden = $( 'ac-glink' ).hidden = ! ( account.user && acGoogle );
	$( 'ac-gstat' ).textContent = account.linked ? t( 'Seotud' ) : t( 'Sidumata' );
	$( 'ac-glink' ).textContent = account.linked ? t( 'Eemalda Google\'i seos' ) : t( 'Seo Google\'i kontoga' );
	$( 'u-acct' ).textContent = account.user || t( 'Logi sisse' ); $( 'u-acct' ).classList.toggle( 'on', !! account.user );
	paintPlayer();
	if ( hub && inMenu && menuView === 'home' ) hub.home();
	let fnd = ''; try { if ( account.user && game.data ) fnd = `${t( 'Level' )} ${xp.level} | ${t( titleOf( xp.level ) )} | ${xp.total.toLocaleString( 'et-EE' )} XP | ${t( 'Vaatekohad' )} ${viewsIn( game.data, game.found.views )}/${viewsAll( game.data )} | ${t( 'Tallinna märgid' )} ${tokensFound()}/${TLN_N} | ${t( 'Tanklad' )} ${game.progress().fuel}/${STATIONS.length}`; } catch { /* game not ready */ }
	$( 'ac-msg' ).textContent = msg !== undefined ? msg : account.enabled ? ( account.user ? fnd : t( 'Logi sisse, et sinu ajad läheksid edetabelisse.' ) ) : t( 'Kontod ei ole veel sisse lülitatud.' );

}

// the signed-out form has three faces: 'in' (email + password), 'up' (the same with a user name, for a new account)
// and 'name' (a first sign-in with Google picks its user name)
let acMode = 'in', acGoogle = false;
function setAcMode( m, focus ) {

	acMode = m; $( 'ac-out' ).dataset.mode = m;
	for ( const el of $( 'ac-out' ).querySelectorAll( '[data-m]' ) ) el.style.display = el.dataset.m.split( ' ' ).includes( m ) && ( acGoogle || ( el.id !== 'ac-gwrap' && el.id !== 'ac-or' ) ) ? '' : 'none';
	$( 'ac-gwrap' ).hidden = $( 'ac-or' ).hidden = false;
	$( 'ac-pass' ).autocomplete = m === 'up' ? 'new-password' : 'current-password';
	if ( focus && menuView === 'settings' ) focusOn( $( focus ).closest( '.nav' ) );

}

const acBusy = on => { for ( const id of [ 'ac-in', 'ac-up', 'ac-gok', 'ac-google' ] ) $( id ).disabled = on; };
for ( const id of [ 'ac-user', 'ac-mail', 'ac-pass' ] ) $( id ).onkeydown = e => { if ( e.code === 'Enter' || e.code === 'NumpadEnter' ) { e.stopPropagation(); e.preventDefault(); $( acMode === 'name' ? 'ac-gok' : acMode === 'up' ? 'ac-up' : 'ac-in' ).click(); return; } fieldKey( e ); };
$( 'ac-in' ).onclick = async () => { if ( ! account.enabled ) return refreshAccount(); if ( acMode !== 'in' ) { setAcMode( 'in', 'ac-mail' ); return refreshAccount(); } acBusy( true ); try { await account.signIn( $( 'ac-mail' ).value.trim(), $( 'ac-pass' ).value ); $( 'ac-pass' ).value = ''; refreshAccount(); resetReady = account.me().then( j => { checkReset( j ); refreshAccount(); paidSeen(); } ); syncRecords(); openSignAsk( 'welcome' ); streak && resetReady.then( () => streak.check() ); } catch ( e ) { refreshAccount( e.message ); } acBusy( false ); };
$( 'ac-up' ).onclick = async () => { if ( ! account.enabled ) return refreshAccount(); if ( acMode !== 'up' ) { setAcMode( 'up', 'ac-user' ); return refreshAccount( t( 'Vali kasutajanimi, kirjuta e-post ja salasõna ning vajuta Loo konto.' ) ); } acBusy( true ); try { const r = await account.signUp( $( 'ac-user' ).value, $( 'ac-mail' ).value.trim(), $( 'ac-pass' ).value ); $( 'ac-pass' ).value = ''; setAcMode( 'in' ); refreshAccount( r === 'confirm' ? t( 'Saatsime sulle kinnituskirja. Ava kiri ja kinnita oma e-post.' ) : undefined ); } catch ( e ) { refreshAccount( e.message ); } acBusy( false ); };
$( 'ac-google' ).onclick = async () => { acBusy( true ); refreshAccount( t( 'Viime sind Google\'isse…' ) ); if ( ! await account.googleStart() ) { acBusy( false ); refreshAccount( t( 'Google\'iga sisselogimine ei õnnestunud. Proovi uuesti.' ) ); } };
$( 'ac-gok' ).onclick = async () => { acBusy( true ); try { await account.googleName( $( 'ac-user' ).value ); $( 'ac-user' ).value = ''; setAcMode( 'in' ); refreshAccount(); resetReady = account.me().then( j => { checkReset( j ); refreshAccount(); paidSeen(); } ); syncRecords(); openSignAsk( 'welcome' ); streak && resetReady.then( () => streak.check() ); } catch ( e ) { refreshAccount( e.message ); } acBusy( false ); };
$( 'ac-gno' ).onclick = () => { account.googleCancel(); $( 'ac-user' ).value = ''; setAcMode( 'in' ); refreshAccount(); };
$( 'ac-rename' ).onkeydown = e => { if ( e.code === 'Enter' || e.code === 'NumpadEnter' ) { e.stopPropagation(); e.preventDefault(); $( 'ac-rnok' ).click(); return; } fieldKey( e ); };
$( 'ac-rnok' ).onclick = async () => {

	const v = $( 'ac-rename' ).value.trim();
	if ( ! v ) { focusOn( $( 'ac-rnrow' ) ); $( 'ac-rename' ).focus(); return refreshAccount( t( 'Kirjuta uus kasutajanimi' ) ); }
	$( 'ac-rnok' ).disabled = true;
	try { const u = await account.rename( v ); $( 'ac-rename' ).value = ''; refreshAccount( t( 'Sinu uus kasutajanimi on' ) + ' ' + u ); track( 'account', 'rename' ); if ( liveRef && liveRef.reconnect ) liveRef.reconnect(); }
	catch ( e ) { refreshAccount( e.message ); account.me().then( () => refreshAccount( e.message ) ); }

};
$( 'ac-off' ).onclick = () => { cloudFlush(); account.signOut(); refreshAccount(); streak && streak.strip( $( 'hub-streak' ) ); if ( ! carOpen( S.car ) ) selectCar( CAR_SPECS.find( c => carOpen( c.id ) ).id ); refreshUI(); };
$( 'ac-glink' ).onclick = async () => {

	const b = $( 'ac-glink' ); b.disabled = true;
	try {

		if ( account.linked ) { await account.unlink(); refreshAccount( t( 'Google\'i seos on eemaldatud.' ) ); }
		else { refreshAccount( t( 'Viime sind Google\'isse…' ) ); if ( await account.googleStart( true ) ) return; refreshAccount( t( 'Google\'iga sidumine ei õnnestunud. Proovi uuesti.' ) ); }

	} catch ( e ) { refreshAccount( e.message ); }
	b.disabled = false;

};
// the Google link of an account signed in earlier is asked from the server once
$( 'ac-forgot' ).onclick = async () => { const mail = $( 'ac-mail' ).value.trim(); if ( ! mail ) return refreshAccount( t( 'Kirjuta oma e-post ja vajuta uuesti.' ) ); try { await account.forgot( mail ); refreshAccount( t( 'Kui selle e-postiga konto on olemas, saatsime sinna salasõna vahetamise lingi.' ) ); } catch ( e ) { refreshAccount( e.message ); } };
setAcMode( 'in' );
account.google().then( on => { acGoogle = on; setAcMode( acMode ); refreshAccount(); } );
// back from the confirmation email or from Google: signed in, or a new Google account picks its user name on the account page
account.fromLink().then( r => {

	if ( r === 'linked' ) { showView( 'settings', { tab: 'acct' } ); refreshAccount( t( 'Google\'i konto on seotud. Nüüd saad sisse logida ka Google\'iga.' ) ); return; }
	if ( r === 'name' ) { $( 'ac-user' ).value = account.pending.suggest; setAcMode( 'name' ); showView( 'settings', { tab: 'acct' } ); setAcMode( 'name', 'ac-user' ); refreshAccount( '' ); return; }
	refreshAccount( typeof r === 'string' ? r : undefined );
	if ( r === true ) { resetReady = account.me().then( j => { checkReset( j ); refreshAccount(); paidSeen(); } ); syncRecords(); openSignAsk( 'welcome' ); streak && resetReady.then( () => streak.check() ); }
	else if ( typeof r === 'string' ) showView( 'settings', { tab: 'acct' } );

} );

// The driving settings (model + driver aids) are kept per account: on sign-in and at start the account's choice comes down;
// an account that has none yet gets this device's. A change goes up a moment later. Guests keep them in the browser only.
var prefsT = 0, prefsReady = false; // var: setAid may run before this line
function prefsNow() { return { model: S.model, aid: S.aid, ctl: CTL.diff() }; }
function prefsChanged() {

	if ( ! account.user || ! prefsReady ) return;
	clearTimeout( prefsT );
	prefsT = setTimeout( () => account.putPrefs( prefsNow() ), 1500 );

}
// ---------- player emblems (src/emblem.js, src/emblem-editor.js; Karjäär > the avatar) ----------
// the account keeps the emblem: at sign-in the server's wins, and one made as a guest goes up when the account has none
async function emblemSync() {

	if ( ! account.user ) return;
	const code = await account.emblemGet();
	if ( code === null ) return;
	if ( code ) { const L = decodeEmblem( code ); if ( L ) { setOwnEmblem( L ); emblemOnCars(); } }
	else if ( ownCode() ) account.emblemSet( ownCode() );
	paintPlayer();

}
// the sticker on the player's car and on every car the garage keeps
function emblemOnCars() {

	const L = ownEmblem();
	if ( car && car.setEmblem ) car.setEmblem( L );
	for ( const c of showCache.values() ) if ( c.setEmblem ) c.setEmblem( L );

}
let emblemT = 0;
const emblemEd = initEmblemEditor( {
	root: $( 'emblem' ), t, user: () => account.user, back: () => menuBack(),
	achShapes: () => ach.t.map( ( k, i ) => k >= 2 ? i + 1 : 0 ).filter( Boolean ),
	changed() {

		emblemOnCars(); paintPlayer();
		clearTimeout( emblemT );
		if ( account.user ) emblemT = setTimeout( () => account.emblemSet( ownCode() ), 1200 );

	},
} );

async function prefsSync() {

	if ( ! account.user ) return;
	const p = await account.prefs();
	if ( p === undefined ) return; // could not be read: keep what this device has, try again next time
	prefsReady = true;
	if ( ! p ) { account.putPrefs( prefsNow() ); return; }
	// a saved model from the account is ignored: everyone drives the arcade model (20 Dec 2026)
	const a = p.aid;
	if ( a && typeof a === 'object' && [ 'auto', 'semi', 'manual' ].includes( a.box ) ) {

		S.aid = { abs: !! a.abs, tc: !! a.tc, esc: [ 0, 1, 2 ].includes( a.esc ) ? a.esc : 0, steer: [ 0, 1, 2 ].includes( a.steer ) ? a.steer : 0, brake: !! a.brake, box: a.box };
		store.set( 'aid', S.aid ); vehicle.setAssist( S.aid );

	}

	// the button map (Seaded > Kontroller): the account's wins; an account without one gets this device's on the next change
	if ( p.ctl && typeof p.ctl === 'object' ) { CTL.fromAccount( p.ctl ); ctlUI.refresh(); } else if ( Object.keys( CTL.diff() ).length ) account.putPrefs( prefsNow() );
	refreshUI();

}

// records set on this device go up to the boards (the server keeps only what beats the player's best there)
// An account whose progress was reset (worker: table resets; GET /api/me answers `reset`, a time): this device's progress goes
// too, once, before anything is synced up, and the page starts again as a new player (full onboarding).
const PROGRESS = [ 'parts', 'partsShown', 'shops', 'dealers1', 'shopAsked', 'xp', 'tokens2', 'views3', 'fuel1', 'wash1', 'charge1', 'batt', 'dirt1', 'food1', 'photo1', 'played', 'unlocksShown', 'starter', 'onb', 'distDone', 'acp', 'sess', 'cour', 'polt', 'daily', 'tank', 'dz1', 'jumps', 'sj1', 'fb1', 'fbg', 'drift', 'cams', 'evcat', 'evday', 'car', 'spot', 'rival', 'ach', 'achs', 'drone1', 'resc' ];
function checkReset( me ) {

	if ( ! me || ! ( me.reset > store.get( 'resetSeen', 0 ) ) ) return false;
	try {

		for ( const k of Object.keys( localStorage ) ) {

			if ( ! k.startsWith( 'tsoit2.' ) ) continue;
			const n = k.slice( 7 );
			if ( PROGRESS.includes( n ) || n.startsWith( 'best.' ) || n.startsWith( 'ghost.' ) ) localStorage.removeItem( k );

		}

	} catch { /* private mode */ }
	store.set( 'resetSeen', me.reset );
	location.reload();
	return true;

}

let resetReady = account.user ? account.me().then( j => { checkReset( j ); refreshAccount(); paidSeen(); } ) : Promise.resolve();
async function syncRecords() {

	await resetReady;

	prefsSync();
	emblemSync();

	const d = game.data;
	if ( ! account.user || ! d ) return;
	const carId = c => ( CAR_SPECS.find( s => s.id === c || s.name === c ) || { id: 'rally' } ).id;
	const times = [], scores = [];
	const ids = [ ...d.tracks.flatMap( T => [ T.id, T.id + '.r' ] ), ...d.sprints.map( ( s, i ) => s.id || 'sprint.' + i ), DRAG_BOARD, OFF_BOARD, OFF_MOTO ];
	for ( const id of ids ) { const b = game.best( id ); if ( b && isFinite( b.t ) ) times.push( { track: id, ms: Math.round( b.t * 1000 ), car: carId( b.car ) } ); }
	for ( const k of [ 'dist', 'air', 'h' ] ) { const b = game.jumpBest[ k ]; if ( b ) scores.push( { board: 'jump.' + k, v: b.v, car: carId( b.car ) } ); }
	if ( game.sjBest ) scores.push( { board: 'jump.nomme', v: game.sjBest.v, car: carId( game.sjBest.car ) } );
	if ( game.fbBest ) scores.push( { board: 'fb.alecoq', v: game.fbBest.v, car: carId( game.fbBest.car ) } );
	if ( game.fbGoals > 0 ) scores.push( { board: 'fb.goals', v: game.fbGoals, car: S.car } );
	if ( drone.found.size ) scores.push( { board: DRONE_BOARD, v: drone.found.size, car: S.car } );
	if ( game.coin.best > 0 ) scores.push( { board: COIN_BOARD, v: game.coin.best, car: S.car } );
	for ( const id in game.hpBest ) { const b = game.hpBest[ id ]; if ( b && /^[a-z0-9]{1,8}$/.test( id ) ) scores.push( { board: 'jump.harku.' + id, v: b.v, car: carId( b.car ) } ); }
	for ( const id in game.sjsBest ) { const b = game.sjsBest[ id ]; if ( b && /^[a-z0-9]{1,12}$/.test( id ) ) scores.push( { board: 'jump.street.' + id, v: b.v, car: carId( b.car ) } ); }
	if ( game.driftBest ) scores.push( { board: 'drift', v: game.driftBest.v, car: carId( game.driftBest.car ) } );
	for ( const z of d.zones ) { const v = game.dzBest[ z.id ]; if ( v ) scores.push( { board: 'zone.dz.' + z.id, v, car: S.car } ); }
	const top = Math.max( 0, ...Object.values( game.camBest ) );
	if ( top ) scores.push( { board: 'speed', v: top, car: S.car } );
	{ const cb = store.get( 'courBest', 0 ); if ( cb >= 1 ) scores.push( { board: 'courier', v: cb, car: S.car } ); }
	{ const P = store.get( 'polt', null ); if ( P && P.eur >= 1 ) scores.push( { board: 'polt.eur', v: P.eur, car: S.car } ); if ( P && P.best >= 1 ) scores.push( { board: 'polt.shift', v: P.best, car: S.car } ); }
	for ( const q of boonus.scores( i => DISTRICTS[ i ] ) ) scores.push( { ...q, car: S.car } );
	account.sync( { times, scores } ).then( r => {

		// new bests the server has not seen need their recording (the ghost kept on this device with the best)
		for ( const id of ( r && r.need ) || [] ) {

			const b = game.best( id ), g = store.get( 'ghost.' + id, null );
			if ( b && g ) account.submit( id, b.t, carId( b.car ), presetOf( S.aid ), undefined, g, S.colors[ carId( b.car ) ] || 0 );

		}

	} );
	// what this device has found goes up, what the account found elsewhere comes down
	account.found( [ ...game.found.views ], [ ...game.found.tokens ], [ ...game.found.fuel ], career ? { food: [ ...career.found.food ], photo: [ ...career.found.photo ], secret: secrets.keys(), wash: [ ...game.found.wash ], charge: [ ...game.found.charge ] } : { wash: [ ...game.found.wash ], charge: [ ...game.found.charge ] } ).then( r => { if ( r ) { game.mergeFound( r.views, r.tokens, r.fuel, r.more && r.more.wash, r.more && r.more.charge ); career && career.mergeFound( r.more ); if ( r.more && secrets.merge( r.more.secret ) ) sortGarage(); refreshAccount(); checkUnlocks(); refreshUI(); } } );
	// the account's save (src/cloudsave.js) after the XP, so a level's cars and parts are open when the page loads again:
	// what another device changed comes in with a reload, when that costs the player nothing (in the menu, not mid drive)
	xpSync().then( () => { refreshAccount(); return cloudCheck(); } ).then( c => {

		if ( ! c || ! c.n ) return;
		if ( inMenu || ! started ) { c.apply(); location.reload(); }
		else toast( t( 'Sinu konto seis on mujal muutunud. Laadi leht uuesti, et see siia jõuaks.' ), 6000 );

	} );

}

// ---------- leaderboards ----------
// Left: the groups (overall, circuits, sprint, jumps, drift, speed) and the boards in the group with the leader and
// your place. Right: the chosen board's top 50; a name opens that player's records.
// Lap and sprint times: less is better. Jumps, drift and speed: more is better.
let lbSub = null; // { board } | { player } | { overall } | null
let lbGen = 0, lbListGen = 0, lbPrev = null, pendingBoard = null, lbT = 0;
let lbGroup = store.get( 'lbgroup', 'overall' );

const carName = id => { if ( id === 'patrol' ) return ''; const c = CAR_SPECS.find( s => s.id === id ); return c ? c.name : id || ''; };
// a table's car cell: the name, then the class badge (it stays whole when the name is cut)
const carCell = ( id, pi ) => { const e = mkEl( 'span', 'carc' ), p = piBadge( id, pi ); e.append( mkEl( 'q', '', carName( id ) ) ); if ( p ) e.append( p ); return e; };
// boards a car's class says something about: not the insurance class, the patrol or the courier's pay
const classBoard = id => ! /^(bk\.|patrol|courier|polt\.)/.test( id );
let lbClass = '';
// "Klass: Kõik D C B A S R" over a board's table; fn runs after a pick
function classFilter( into, fn ) {

	const box = mkEl( 'div', 'pi-filt' ); box.setAttribute( 'role', 'group' ); box.setAttribute( 'aria-label', t( 'Autoklass' ) );
	for ( const l of [ '', ...PI_CLASSES.map( c => c[ 0 ] ) ] ) {

		const b = mkEl( 'button', 'nav' + ( l ? ' pi pi-' + l : ' chip' ) ); if ( l ) b.append( mkEl( 'strong', '', l ) ); else b.textContent = t( 'Kõik klassid' );
		b.dataset.cls = l; b.setAttribute( 'aria-pressed', l === lbClass ); if ( l ) b.title = `${t( 'Autoklass' )} ${l}`;
		b.onclick = () => { lbClass = l; fn(); };
		box.append( b );

	}

	into.append( box );

}
// the board id of a district (worker districtSlug: lower case, no diacritics, letters only)
const patrolSlug = d => d.toLowerCase().replace( /õ/g, 'o' ).replace( /ä/g, 'a' ).replace( /ö/g, 'o' ).replace( /ü/g, 'u' ).replace( /[^a-z]/g, '' );
function boardInfo( id ) {

	const d = game.data || { tracks: [], sprints: [] };
	const fmtN = n => Math.round( n ).toLocaleString( 'et-EE' );
	if ( id === COIN_BOARD ) return { group: 'find', name: t( 'Mündipesu' ) + ' | ' + t( 'parim pesu' ), fmt: v => Math.round( v ).toLocaleString( 'et-EE' ) + ' ' + t( 'punkti' ) };
	if ( id === DRONE_BOARD ) return { group: 'drone', name: t( 'Droon' ) + ' | ' + t( 'pildile saadud maamärgid' ), fmt: v => Math.round( v ) + ' / ' + DRONE_TARGETS.length };
	if ( id === OFF_MOTO ) return { group: 'off', name: t( 'Maastik' ) + ' | ' + t( 'Vanakas enduroga' ), fmt: v => fmtTime( v / 1000 ) };
	if ( id === OFF_BOARD ) return { group: 'off', name: t( 'Maastik' ) + ' | Vanakas', fmt: v => fmtTime( v / 1000 ) };
	if ( id === DRAG_BOARD ) return { group: 'drag', name: t( 'Kiirendus' ) + ' | Rocca al Mare, 201 m', fmt: v => fmtDrag( v / 1000 ) };
	if ( id === 'fb.goals' ) return { group: 'fb', name: t( 'Jalgpall' ) + ' | ' + t( 'väravad mängudes teistega' ), fmt: v => Math.round( v ) + ' ' + t( Math.round( v ) === 1 ? 'värav' : 'väravat' ) };
	if ( id === 'fb.alecoq' ) return { group: 'fb', name: 'A. Le Coq Arena | ' + t( 'autojalgpall' ), fmt: v => Math.round( v ) + ' ' + t( Math.round( v ) === 1 ? 'värav' : 'väravat' ) };
	if ( id === 'jump.nomme' ) return { group: 'jump', name: t( 'Nõmme suusahüppemägi' ), fmt: v => v.toFixed( 1 ) + ' m' };
	if ( id.startsWith( 'jump.street.' ) ) { const S = STREET_JUMPS.find( q => q.id === id.slice( 12 ) ); return { group: 'jump', name: S ? t( S.name ) : id.slice( 12 ), fmt: v => v.toFixed( 1 ) + ' m' }; }
	if ( id.startsWith( 'jump.harku.' ) ) { const f = stuntpark.jumps.find( q => q.id === id.slice( 11 ) ); return { group: 'jump', name: 'Harku | ' + ( f ? t( f.name ) : id.slice( 11 ) ), fmt: v => v.toFixed( 1 ) + ' m' }; }
	if ( id.startsWith( 'jump.' ) ) {

		const k = id.slice( 5 );
		return { group: 'jump', name: t( { dist: 'Pikim hüpe', air: 'Kauem õhus', h: 'Kõrgeim hüpe' }[ k ] ), fmt: v => k === 'air' ? v.toFixed( 2 ) + ' s' : v.toFixed( 1 ) + ' m' };

	}

	if ( id === 'drift' ) return { group: 'drift', name: t( 'Suurim driftikombo' ), fmt: fmtN };
	if ( id.startsWith( 'zone.dz.' ) ) { const z = ( d.zones || [] ).find( q => 'zone.dz.' + q.id === id ); return { group: 'drift', name: z ? z.name : id.slice( 8 ), fmt: fmtN }; }
	if ( id.startsWith( 'zone.' ) ) return { group: 'drift', name: id.slice( 5 ), fmt: fmtN };
	if ( id === 'speed' ) return { group: 'speed', name: t( 'Suurim kiirus kaamera all' ), fmt: v => Math.round( v ) + ' km/h' };
	if ( id === 'courier' ) return { group: 'courier', name: 'Polt | ' + t( 'Kulleri reiting' ), fmt: v => v.toFixed( 2 ).replace( '.', getLang() === 'en' ? '.' : ',' ) + ' ★' };
	// Polt's pay (career.js delivered): the best shift and everything earned
	// Kaardipatrull: patrol XP, all of it and per district (worker patrolBoards)
	if ( id === 'patrol' || id.startsWith( 'patrol.' ) ) { const D = DISTRICTS.find( q => patrolSlug( q.name ) === id.slice( 7 ) ); return { group: 'patrol', name: t( 'Kaardipatrull' ) + ( D ? ' | ' + D.name : '' ), fmt: v => Math.round( v ).toLocaleString( 'et-EE' ) + ' XP' }; }
	if ( id === 'polt.shift' || id === 'polt.eur' ) return { group: 'courier', name: 'Polt | ' + t( id === 'polt.shift' ? 'Parim vahetus' : 'Teenitud kokku' ), fmt: v => v.toFixed( 2 ).replace( '.', getLang() === 'en' ? '.' : ',' ) + ' €' };
	// Boonusklass (src/boonus.js): the week's class, the longest clean streak, each district's cleanest driver
	if ( id.startsWith( 'bk.' ) ) {

		const cls = v => { const i = classOf( rateOfV( v ) ); return `${CLASSES[ i ]} | ${PREMIUM[ i ]} €`; };
		if ( id === 'bk.seeria' ) return { group: 'bk', name: t( 'Pikim puhas seeria' ), fmt: v => v.toFixed( 1 ).replace( '.', getLang() === 'en' ? '.' : ',' ) + ' km' };
		if ( id.startsWith( 'bk.w.' ) ) return { group: 'bk', name: t( 'Nädala riskihinnang' ) + ' | ' + t( 'nädal' ) + ' ' + Number( id.slice( 9 ) ), fmt: cls };
		if ( id.startsWith( 'bk.d.' ) ) { const D = DISTRICTS[ Number( id.slice( 5 ) ) ]; return { group: 'bk', name: t( 'Puhtaim juht' ) + ' | ' + ( D ? D.name : id.slice( 5 ) ), fmt: cls }; }

	}

	const ms = v => fmtTime( v / 1000 );
	// career.js: street records ('st.<street>.a|b') and the daily drive ('daily.<yyyymmdd>')
	if ( id.startsWith( 'st.' ) ) return { group: 'street', name: career.streetName( id ), fmt: ms };
	if ( id.startsWith( 'daily.' ) ) return { group: 'daily', name: t( 'Päeva sõit' ) + ' ' + id.slice( 12, 14 ) + '.' + id.slice( 10, 12 ), fmt: ms };
	if ( id.startsWith( 'resc.' ) ) { const J = RESCUE_JOBS.find( j => rescueBoard( j ) === id ); return { group: 'resc', name: J ? `${t( J.name )} | ${J.street}` : id, fmt: ms }; }
	if ( id.startsWith( 'sprint.' ) ) { const s = d.sprints.find( ( q, i ) => ( q.id || 'sprint.' + i ) === id ); return { group: 'sprint', name: s ? s.name : id, fmt: ms }; }
	const rev = id.endsWith( '.r' ), T = d.tracks.find( x => x.id === ( rev ? id.slice( 0, - 2 ) : id ) );
	return { group: 'circuit', name: ( T ? T.name : id ) + ( rev ? ' | ' + t( 'tagurpidi' ) : '' ), fmt: ms };

}

// the record mails name the board the way the leaderboards do (account.js lbl)
account.label = boardInfo;

function allBoards() {

	const d = game.data || { tracks: [], sprints: [], zones: [] };
	return [
		[ t( 'Ringrajad' ), d.tracks.flatMap( T => [ T.id, T.id + '.r' ] ) ],
		[ t( 'Sprint' ), d.sprints.map( ( q, i ) => q.id || 'sprint.' + i ) ],
		[ t( 'Kiirendus' ), [ DRAG_BOARD ] ],
		[ t( 'Päeva sõit' ), career.dailyOf() ? [ career.dailyOf().id ] : [] ],
		// the street records: the ones you have driven, then the longest streets
		[ t( 'Tänavarekordid' ), [ ...new Set( [ ...career.streets.flatMap( q => [ q.id + '.a', q.id + '.b' ] ).filter( id => game.best( id ) ), ...career.streets.slice( 0, 12 ).map( q => q.id + '.a' ) ] ) ] ],
		[ t( 'Hüpped' ), [ 'jump.nomme', ...STREET_JUMPS.map( S => 'jump.street.' + S.id ), ...stuntpark.jumps.map( f => 'jump.harku.' + f.id ), 'jump.dist', 'jump.air', 'jump.h' ] ],
		[ t( 'Drift' ), [ 'drift', ...d.zones.map( z => 'zone.dz.' + z.id ) ] ],
		[ t( 'Kiirus' ), [ 'speed' ] ],
		[ 'Polt', [ 'courier', 'polt.shift', 'polt.eur' ] ],
		[ t( 'Kaardipatrull' ), [ 'patrol', ...DISTRICTS.map( q => 'patrol.' + patrolSlug( q.name ) ) ] ],
		[ t( 'Jalgpall' ), [ 'fb.alecoq', 'fb.goals' ] ],
		[ t( 'Maastik' ), [ OFF_BOARD, OFF_MOTO ] ],
		[ t( 'Droon' ), [ DRONE_BOARD ] ],
		[ t( 'Väljakutsed' ), RESCUE_JOBS.map( rescueBoard ) ],
		[ t( 'Mündipesu' ), [ COIN_BOARD ] ],
		[ t( 'Kindlustuse riskihinnang' ), [ 'bk.w.' + weekId(), 'bk.seeria', ...DISTRICTS.map( ( q, i ) => 'bk.d.' + i ) ] ],
	];

}

const lbEl = () => $( 'boardlist' );
function lbHead( text, into = lbEl() ) { const e = document.createElement( 'div' ); e.className = 'mhead'; e.textContent = text; into.append( e ); }
function lbNote( text, fn, into = lbEl() ) {

	const e = document.createElement( fn ? 'button' : 'div' );
	e.className = 'lbnote' + ( fn ? ' nav' : '' ); e.textContent = text;
	if ( fn ) e.onclick = fn;
	into.append( e ); return e;

}
// one place on a board: rank, name, value, car
// driver-aid badge next to a time: which preset it was set with (nothing for records from before aids existed)
const AID_TAG = { easy: [ 'A', 'Algaja' ], medium: [ 'K', 'Keskmine' ], pro: [ 'P', 'Pro' ], custom: [ 'C', 'Kohandatud' ] };
const AID_TAG_EN = { easy: 'B', medium: 'I', pro: 'P', custom: 'C' };
function aidBadge( a ) {

	if ( ! AID_TAG[ a ] ) return '';
	return `<span class="aidb aid-${a}" title="${t( 'Abid: ' + AID_TAG[ a ][ 1 ] )}">${getLang() === 'en' ? AID_TAG_EN[ a ] : AID_TAG[ a ][ 0 ]}</span>`;

}

function lbLine( rank, name, value, sub, mine, fn, assist, into = lbEl() ) {

	const b = document.createElement( fn ? 'button' : 'div' );
	b.className = 'lbline' + ( fn ? ' nav' : '' ) + ( mine ? ' mine' : '' ) + ( rank <= 3 ? ' p' + rank : '' );
	b.innerHTML = '<i></i><b></b><em></em><small></small>';
	b.children[ 0 ].textContent = rank; b.children[ 1 ].textContent = name; b.children[ 2 ].textContent = value; b.children[ 3 ].textContent = sub;
	const lv = account.levelOf( name );
	if ( lv ) { const c = document.createElement( 'span' ); c.className = 'lvl'; c.textContent = lv; c.title = t( 'Level' ) + ' ' + lv; b.children[ 1 ].prepend( c ); }
	if ( assist ) b.children[ 2 ].insertAdjacentHTML( 'afterbegin', aidBadge( assist ) );
	if ( fn ) b.onclick = fn;
	into.append( b ); return b;

}

// The leaderboard look (Martin, 14 Dec 2026: "like in games, eye candy, a chase: I want to be high up"): the top three on a
// podium (gold, silver, bronze; second, first, third side by side, the winner tallest), then the rows; your own row is always
// there, pinned to the bottom of the pane when you are far down (154.), and a player with no place gets an invitation row
// instead (sign in, or o.invite: a line and a button). A social flex: no XP or prizes come from a place (yet).
// o: { rows: [ { rank, username, value, sub, mine, fn, ghost } ], me: { rank, value, sub } | null, limit, invite: { text, cta, go },
//   bare: only your row or the invitation (the rows are drawn elsewhere), noMe: no row of yours at all, onSheet: your row is on a list drawn elsewhere down to this place }
function podiumBoard( box, o ) {

	const mk = ( tag, cls, txt ) => { const e = document.createElement( tag ); if ( cls ) e.className = cls; if ( txt != null ) e.textContent = txt; return e; };
	const rows = o.rows || [], limit = o.limit || 10, wrap = mk( 'div', 'lbpod' );
	box.append( wrap );
	if ( ! rows.length && ! o.bare ) wrap.append( mk( 'div', 'lbnote', t( 'Siin pole veel kellegi tulemust. Sõida esimesena!' ) ) );
	// v4: the Edetabelid page shows one plain table (the prototype); the event pages keep the podium
	const top = box.closest && box.closest( '#v-boards' ) ? [] : rows.filter( r => r.rank <= 3 ).slice( 0, 3 );
	if ( top.length ) {

		const pod = mk( 'div', 'pod' );
		for ( const r of [ top[ 1 ], top[ 0 ], top[ 2 ] ] ) {

			if ( ! r ) { pod.append( mk( 'div', 'pod-c empty' ) ); continue; }
			const c = mk( r.fn ? 'button' : 'div', 'pod-c p' + r.rank + ( r.mine ? ' mine' : '' ) + ( r.fn ? ' nav' : '' ) );
			const av = mk( 'span', 'pod-av' ); av.innerHTML = avatarSVG( avatarOf( r.username, store ) );
			const medal = mk( 'span', 'medal', String( r.rank ) );
			const nm = mk( 'b' ); nm.textContent = r.username;
			const lv = account.levelOf( r.username ); if ( lv ) { const l = mk( 'span', 'lvl', String( lv ) ); l.title = t( 'Level' ) + ' ' + lv; nm.prepend( l ); }
			c.append( av, medal, nm, mk( 'em', '', r.value ), mk( 'small', '', r.sub || '' ) );
			if ( r.ghost ) { c.classList.add( 'ghost' ); c.dataset.u = r.username; }
			if ( r.fn ) c.onclick = r.fn;
			pod.append( c );

		}

		wrap.append( pod );

	}

	const list = mk( 'div', 'lbrows' );
	for ( const r of rows.filter( r => r.rank > 3 || ! top.includes( r ) ).slice( 0, Math.max( 0, limit - top.length ) ) ) {

		const b = lbLine( r.rank, r.username, r.value, r.sub || '', r.mine, r.fn || null, r.assist, list );
		if ( r.ghost ) { b.classList.add( 'ghost' ); b.dataset.u = r.username; b.children[ 3 ].dataset.g = t( 'sõida tema vastu' ); }

	}

	if ( list.children.length ) wrap.append( list );
	if ( o.noMe ) return wrap;
	const shown = rows.slice( 0, limit ).some( r => r.mine ) || ( o.me && o.me.rank <= o.onSheet );
	if ( o.me && ! shown ) {

		const pin = mk( 'div', 'lbpin' ), gap = o.me.rank - Math.min( limit, rows.length );
		if ( gap > 1 ) pin.append( mk( 'div', 'lbgap', '⋯ ' + ( gap - 1 ) + ' ' + t( 'sõitjat vahel' ) ) );
		lbLine( o.me.rank, account.user, o.me.value, o.me.sub || '', true, null, o.me.assist, pin ).classList.add( 'pinned' );
		wrap.append( pin );

	} else if ( ! o.me && ! shown ) {

		// no place yet: an invitation instead of an empty row
		const inv = mk( 'div', 'lbinvite' ), av = mk( 'span', 'pod-av' );
		av.innerHTML = avatarSVG( avatarOf( account.user, store ) );
		const txt = mk( 'span', 'txt' );
		txt.append( mk( 'b', '', account.user || t( 'Sina' ) ), mk( 'small', '', account.user ? ( o.invite && o.invite.text ) || t( 'Sinu tulemust siin veel ei ole.' ) : t( 'Logi sisse ja jõua edetabelisse' ) ) );
		inv.append( mk( 'i', '', '–' ), av, txt );
		if ( ! account.user ) { const go = mk( 'button', 'ui-btn nav', t( 'Logi sisse' ) ); go.onclick = () => openSignAsk(); inv.append( go ); }
		else if ( o.invite && o.invite.go ) { const go = mk( 'button', 'ui-btn nav', o.invite.cta || t( 'Alusta' ) ); go.onclick = o.invite.go; inv.append( go ); }
		wrap.append( inv );

	}

	return wrap;

}

// the right pane: a title, then the lines
function lbStart( title, sub, kind ) {

	lbSub = sub;
	$( 'lb-best' ).textContent = '';
	$( 'lb-h' ).textContent = title;
	$( 'lb-kind' ).textContent = kind || t( 'Edetabel' );
	{ const k = sub && sub.board ? boardKind( sub.board ) : null; if ( k ) $( 'lb-kind' ).dataset.k = k; else delete $( 'lb-kind' ).dataset.k; }
	lbEl().innerHTML = ''; $( 'lb-rival' ).innerHTML = ''; $( 'lb-filt' ).innerHTML = ''; $( 'lb-side' ).innerHTML = ''; $( 'v-boards' ).classList.toggle( 'lbc', !! ( sub && sub.board ) ); $( 'v-boards' ).classList.toggle( 'lbp', !! ( sub && sub.player ) );
	$( 'lb-detail' ).querySelector( '.dbody' ).scrollTop = 0;
	return ++ lbGen;

}

function lbMark( key ) { for ( const r of $( 'lb-list' ).querySelectorAll( '.ev' ) ) r.setAttribute( 'aria-pressed', r.dataset.key === key ); }
function lbRedraw() { buildBoards( false ); if ( ! lbSub ) return; if ( lbSub.board ) openBoard( lbSub.board, true ); else if ( lbSub.player ) openPlayer( lbSub.player, true ); else openOverall( true ); }
const redrawSub = s => { if ( s.board ) openBoard( s.board, true ); else if ( s.overall ) openOverall( true ); else if ( s.player ) openPlayer( s.player, true ); };

// the boards of a group, with the leader and your place
const GICON = { circuit: SVG( '<path d="M10 34C5 24 12 10 24 10s15 4 14 12-8 6-8 12 8 6 8 6"/>' ), sprint: SVG( '<circle cx="10" cy="36" r="4"/><circle cx="38" cy="12" r="4"/><path d="M13 33Q30 30 24 24T35 15" stroke-dasharray="4 3.5"/>' ), jump: ICON.jump, drift: ICON.zone, speed: ICON.cam, overall: SVG( '<path d="M14 8h20v10a10 10 0 0 1-20 0z"/><path d="M14 12H7v3a7 7 0 0 0 7 7M34 12h7v3a7 7 0 0 1-7 7M24 28v8M16 40h16"/>' ) };
const LB_ICONS = [ 'circuit', 'sprint', 'jump', 'drift', 'speed' ];
function buildLbTabs() {

	const tabs = $( 'lb-tabs' );
	tabs.innerHTML = '';
	const groups = [ [ 'overall', t( 'Üldarvestus' ) ], ...allBoards().map( ( g, i ) => [ String( i ), g[ 0 ] ] ) ];
	if ( ! groups.some( g => g[ 0 ] === lbGroup ) ) lbGroup = 'overall';
	for ( const [ id, name ] of groups ) {

		const b = document.createElement( 'button' );
		b.className = 'tab nav'; b.setAttribute( 'role', 'tab' ); b.dataset.t = id; b.textContent = name;
		{ const g = allBoards()[ + id ], k = g && g[ 1 ].length ? boardKind( g[ 1 ][ 0 ] ) : null; if ( id !== 'overall' && k ) b.dataset.k = k; }
		b.setAttribute( 'aria-selected', id === lbGroup );
		b.onclick = () => { lbGroup = id; store.set( 'lbgroup', id ); for ( const x of tabs.children ) x.setAttribute( 'aria-selected', x === b ); renderBoardList( false, true ); };
		tabs.append( b );

	}

}

async function buildBoards( focusSel ) {

	buildLbTabs();
	await renderBoardList( focusSel !== false, false );

}

async function renderBoardList( focusSel, autoOpen ) {

	const gen = ++ lbListGen, el = $( 'lb-list' );
	el.innerHTML = '';
	if ( ! account.user ) lbNote( t( 'Logi sisse, et ka sinu tulemused edetabelisse jõuaksid.' ) + ' ›', () => openSignAsk(), el );
	const wait = lbNote( t( 'Laen edetabeleid…' ), null, el );
	const L = await leadersNow();
	if ( gen !== lbListGen ) return;
	wait.remove();
	if ( ! L ) { lbNote( t( 'Edetabeleid ei saanud laadida. Proovi hiljem uuesti.' ), null, el ); return; }
	const row = ( key, thumb, title, right, sub, mine, open ) => {

		const b = document.createElement( 'button' );
		b.className = 'ev nav' + ( mine ? ' mine' : '' ); b.dataset.key = key;
		{ const k = boardKind( key ); if ( k ) b.dataset.k = k; }
		b.innerHTML = `<span class="thumb">${thumb}</span><b></b><em></em><small></small>`;
		b.children[ 1 ].textContent = title; b.children[ 2 ].textContent = right; b.children[ 3 ].textContent = sub;
		// v4 C (15 Dec 2026): the board's picture in front
		{ const k = boardKind( key ), im = document.createElement( 'img' ); im.className = 'lbpic'; im.alt = ''; im.loading = 'lazy'; im.src = key === 'overall' ? '/menu/k/circuit.webp' : eventPic( key, k || 'circuit' ); b.prepend( im ); }
		b.onclick = () => { open( false ); focusOn( $( 'lb-detail' ).querySelector( '.nav:not(.dback)' ) || b ); };
		b._peek = () => { clearTimeout( lbT ); lbT = setTimeout( () => open( true ), 150 ); };
		el.append( b ); return b;

	};

	const rows = [];
	if ( lbGroup === 'overall' ) {

		const o1 = L.overall[ 0 ], mo = L.myOverall; $( 'lb-gname' ).textContent = t( 'Üldarvestus' );
		rows.push( row( 'overall', GICON.overall, t( 'Üldarvestus' ), mo ? mo.rank + '.' : '–', ( mo ? `${t( 'Sina' )}: ${mo.rank}. | ${mo.pts} p | ` : '' ) + t( 'Punktid iga edetabeli kümne parima koha eest' ), mo && mo.rank === 1, q => openOverall( q ) ) );

	} else {

		const gi = + lbGroup, [ gname, ids ] = allBoards()[ gi ] || [ '', [] ];
		$( 'lb-gname' ).textContent = gname;
		for ( const id of ids ) {

			const info = boardInfo( id ), top = L.boards[ id ], me = L.me && L.me[ id ];
			const sub = [ top ? `${top.username} | ${carName( top.car )}` : t( 'Veel tulemusi ei ole' ) ];
			if ( top ) sub.push( `${top.n} ${t( top.n === 1 ? 'mängija' : 'mängijat' )}` );
			if ( me ) sub.push( `${t( 'Sina' )}: ${me.rank}. | ${info.fmt( me.v )}` );
			rows.push( row( id, GICON[ LB_ICONS[ gi ] ] || GICON.circuit, info.name, me ? me.rank + '.' : '–', sub.join( ' | ' ), me && me.rank === 1, q => openBoard( id, q ) ) );

		}

	}

	// what the right pane shows: the board asked for, the one open already, or the first of the group
	const want = pendingBoard; pendingBoard = null;
	const keyNow = lbSub ? ( lbSub.board || ( lbSub.overall ? 'overall' : null ) ) : null;
	let pick = rows.find( r => r.dataset.key === want ) || ( ! autoOpen && rows.find( r => r.dataset.key === keyNow ) ) || rows[ 0 ];
	if ( pick ) {

		lbMark( pick.dataset.key );
		if ( want ) { pick.click(); } else if ( ! isNarrow() && ( autoOpen || ! lbSub || ! rows.some( r => r.dataset.key === keyNow ) ) ) pick._peek();
		if ( focusSel && ! want ) focusOn( pick );

	}

}

// the full board of one race, from the leaderboard screen or from the race's own pane
function gotoBoard( id ) {

	const gi = allBoards().findIndex( g => g[ 1 ].includes( id ) );
	lbGroup = gi < 0 ? 'overall' : String( gi );
	store.set( 'lbgroup', lbGroup );
	pendingBoard = id;
	showView( 'boards' );

}

// the career's "Sinu kohad" (15 Dec 2026): your five best places over every board, each opening its board
async function myPlaces() {

	if ( ! account.user ) return null;
	const L = await leadersNow();
	if ( ! L || ! L.me ) return [];
	return Object.entries( L.me ).filter( ( [ id ] ) => ! id.startsWith( 'bk.' ) ).sort( ( a, b ) => a[ 1 ].rank - b[ 1 ].rank ).slice( 0, 8 ).map( ( [ id, m ] ) => {

		const info = boardInfo( id ), top = L.boards[ id ];
		return { id, img: eventPic( id, boardKind( id ) || 'circuit' ), rank: m.rank, name: info.name, note: m.rank === 1 ? t( 'esikoht' ) : top ? `${top.username} ${info.fmt( top.v )}` : '', lead: m.rank === 1, go: () => gotoBoard( id ) };

	} );

}

// variant C pieces (15 Dec 2026), shared by Edetabelid and every mode page: the table in bands (Poodium, Top 10, Sinu ümbrus
// or Edasi) with the columns place, driver, level, car, result, and the side: the top three as cards, then your card
function boardTableC( box, info, rows, mi, onRow, since, mark, cls ) {

	const sheet = mkEl( 'div', 'lbtab' ); box.append( sheet );
	const head = mkEl( 'div', 'lbtab-h' );
	for ( const h of [ '#', t( 'Sõitja' ), t( 'Level' ), t( 'Auto' ), t( 'Tulemus' ) ] ) head.append( mkEl( 'span', '', h ) );
	sheet.append( head );
	const line = r => {

		const b = mkEl( 'button', 'lbr nav' + ( r.mine ? ' mine' : '' ) + ( r.rank <= 3 ? ' p' + r.rank : '' ) );
		b.append( mkEl( 'i', '', r.rank ), mkEl( 'b', '', r.username ), mkEl( 'u', '', account.levelOf( r.username ) || '–' ), carCell( r.car, r.pi ), mkEl( 'em', '', info.fmt( r.v ) ) );
		b.dataset.u = r.username;
		if ( mark ) mark( b, r );
		b.onclick = () => onRow( r );
		return b;

	};
	const band = ( name, cls, list ) => { if ( ! list.length ) return; sheet.append( mkEl( 'div', 'lbband ' + cls, name ) ); for ( const r of list ) sheet.append( line( r ) ); };
	if ( ! rows.length ) sheet.append( mkEl( 'div', 'lbnote', cls ? t( 'Selles klassis tulemusi veel ei ole.' ) : since ? t( 'Selles ajavahemikus tulemusi ei ole.' ) : t( 'Siin pole veel kellegi tulemust. Sõida esimesena!' ) ) );
	band( t( 'Poodium' ), 'b1', rows.slice( 0, 3 ) );
	band( t( 'Top 10' ), 'b2', rows.slice( 3, 10 ) );
	if ( mi >= 10 ) band( t( 'Sinu ümbrus' ), 'b3', rows.slice( mi - 1, mi + 2 ) );
	else if ( rows.length > 10 ) band( t( 'Edasi' ), 'b4', rows.slice( 10 ) );
	return sheet;

}
function boardSideC( side, info, rows, me, mi, act, onTop ) {

	side.innerHTML = '';
	if ( rows.length ) side.append( mkEl( 'div', 'lbs-h', t( 'Tippsõitjad' ) ) );
	rows.slice( 0, 3 ).forEach( ( r, i ) => {

		const c = mkEl( 'button', 'lbtop nav' ); c.style.setProperty( '--m', LB_MED[ i ] );
		const im = mkEl( 'img' ); im.alt = ''; im.loading = 'lazy'; im.src = `./cars/${r.car}.webp`; im.onerror = () => im.remove();
		const tx = mkEl( 'div', 'tx' ); tx.append( mkEl( 'b', '', r.username ), mkEl( 'span', '', info.fmt( r.v ) ) );
		c.append( im, mkEl( 'i', '', ( i + 1 ) + '.' ), tx );
		c.onclick = () => onTop( r );
		side.append( c );

	} );
	const card = mkEl( 'div', 'lbme ui-tile' );
	card.append( mkEl( 'span', 'ui-label', t( 'Sinu koht' ) ) );
	const big = mkEl( 'div', 'big' ); big.append( mkEl( 'b', '', me ? me.rank + '.' : '–' ), mkEl( 'span', '', me ? info.fmt( me.v ) : '' ) ); card.append( big );
	const other = mi > 0 ? rows[ mi - 1 ] : null;
	card.append( mkEl( 'p', '', ! account.user ? t( 'Logi sisse ja jõua edetabelisse' ) : ! me ? t( 'Sinu tulemust siin veel ei ole' ) : other ? `${t( 'Ees' )}: ${other.username}, ${info.fmt( other.v )}` : t( 'Sa oled esimene!' ) ) );
	if ( act ) card.append( act );
	side.append( card );

}

// Menu v4, variant C (Martin's pick, 15 Dec 2026; Carnado-style results board): the board's name big with the time
// filter beside it, the table in bands (Poodium, Top 10, Sinu ümbrus) with each driver's title, and on the right the
// top three as cards with their cars, then your own card with the driver ahead and the ghost button
let lbSince = '', lbRefocus = false;
const LB_MED = [ '#f2c14e', '#c9ced8', '#d0905c' ];
async function openBoard( id, quiet ) {

	const info = boardInfo( id ), grp = allBoards().find( g => g[ 1 ].includes( id ) );
	const gen = lbStart( info.name, { board: id }, grp ? grp[ 0 ] : null );
	lbMark( id );
	if ( ! quiet ) openDetail();
	const mk = ( tag, cls, txt ) => { const e = document.createElement( tag ); if ( cls ) e.className = cls; if ( txt != null ) e.textContent = txt; return e; };
	for ( const [ k, name ] of [ [ '', t( 'Üldine' ) ], [ 'week', t( 'Nädal' ) ], [ 'day', t( 'Täna' ) ] ] ) {

		const c = mk( 'button', 'chip nav', name ); c.setAttribute( 'aria-pressed', k === lbSince );
		c.onclick = () => { lbSince = k; openBoard( id, true ); };
		$( 'lb-filt' ).append( c );

	}

	const again = lbRefocus; lbRefocus = false;
	if ( classBoard( id ) ) classFilter( lbEl(), () => { lbRefocus = true; openBoard( id, true ); } );
	if ( again ) { const f = lbEl().querySelector( '.pi-filt [aria-pressed=true]' ); if ( f ) focusOn( f ); }
	const wait = lbNote( t( 'Laen edetabelit…' ) ), cls = classBoard( id ) ? lbClass : '';
	const B = await account.boardFull( id, lbSince, cls );
	if ( gen !== lbGen ) return;
	wait.remove();
	if ( ! B ) { lbNote( t( 'Edetabelit ei saanud laadida. Proovi hiljem uuesti.' ) ); return; }
	const ghosts = B.rows.length && ghostBoard( id ) ? new Set( await Promise.resolve( account.ghosts( id ) ).catch( () => [] ) || [] ) : new Set();
	if ( gen !== lbGen ) return;
	const ge = ghostBoard( id ), rows = B.rows, me = B.me, mi = rows.findIndex( r => r.mine );

	const other = mi > 0 ? rows[ mi - 1 ] : null;
	boardTableC( lbEl(), info, rows, mi, r => openPlayer( r.username ), lbSince, null, cls );
	let act = null;
	if ( ! account.user ) { act = mk( 'button', 'ui-btn primary nav', t( 'Logi sisse' ) ); act.onclick = () => openSignAsk(); }
	else if ( other && ghosts.has( other.username ) ) { act = mk( 'button', 'ui-btn primary nav', t( 'Sõida kummituse vastu' ) ); act.onclick = () => raceGhostOn( id, other.username ); }
	else if ( ge ) { act = mk( 'button', 'ui-btn primary nav', t( me ? 'Sõida uuesti' : 'Sõida' ) ); act.onclick = () => openEvent( ge[ 0 ], ge[ 1 ] ); }
	boardSideC( $( 'lb-side' ), info, rows, me, mi, act, r => openPlayer( r.username ) );

}

async function openOverall( quiet ) {

	const gen = lbStart( t( 'Üldarvestus' ), { overall: true } );
	lbMark( 'overall' );
	if ( ! quiet ) openDetail();
	const wait = lbNote( t( 'Laen edetabelit…' ) );
	const L = await leadersNow();
	if ( gen !== lbGen ) return;
	wait.remove();
	if ( ! L ) { lbNote( t( 'Edetabelit ei saanud laadida. Proovi hiljem uuesti.' ) ); return; }
	lbNote( t( 'Iga edetabeli kümme parimat saavad punkte: 25, 18, 15, 12, 10, 8, 6, 4, 2 ja 1.' ) );
	const ptsSub = r => `${r.wins} × 1. | ${r.podiums} × ${t( 'poodium' )} | ${r.boards} ${t( 'edetabelit' )}`;
	podiumBoard( lbEl(), { limit: 20, rows: L.overall.map( r => ( { rank: r.rank, username: r.username, value: r.pts + ' p', sub: ptsSub( r ), mine: r.mine, fn: () => openPlayer( r.username ) } ) ),
		me: L.myOverall && { rank: L.myOverall.rank, value: L.myOverall.pts + ' p', sub: ptsSub( L.myOverall ) }, invite: { text: t( 'Iga koht mõne edetabeli esikümnes annab punkte' ) } } );

}

// Podium badges (Martin, 14 Dec 2026: the top 3 as a mark on the player's profile, a social flex, no XP): one chip per group
// of boards (Ringrajad, Sprint, Drift, Polt ...) where the player holds a top three place, in the colour of the best place there
function podiumBadges( P ) {

	if ( ! P || ! P.rows ) return null;
	const at = new Map( P.rows.filter( r => r.rank <= 3 ).map( r => [ r.board, r.rank ] ) );
	if ( ! at.size ) return null;
	const box = mkEl( 'div', 'lbbadges' );
	for ( const [ group, ids ] of allBoards() ) {

		const got = ids.filter( id => at.has( id ) ).map( id => at.get( id ) );
		if ( ! got.length ) continue;
		const best = Math.min( ...got ), b = mkEl( 'span', 'pbadge p' + best );
		b.append( mkEl( 'i', '', String( best ) ), mkEl( 'span', '', `${best === 1 ? t( '1. koht' ) : 'Top 3'} | ${group}` ) );
		if ( got.length > 1 ) b.append( mkEl( 'small', '', '× ' + got.length ) );
		box.append( b );

	}

	return box.children.length ? box : null;

}
async function myBadges( user ) { const P = await account.player( user ); return podiumBadges( P ); }

async function openPlayer( name, quiet ) {

	const back = lbSub && ! lbSub.player ? lbSub : lbPrevSub;
	lbPrevSub = back;
	lbPrev = back ? () => redrawSub( back ) : null;
	const gen = lbStart( t( 'Mängija' ), { player: name }, t( 'Mängija' ) );
	if ( ! quiet ) openDetail();
	const wait = lbNote( t( 'Laen…' ) );
	const P = await account.player( name );
	if ( gen !== lbGen ) return;
	wait.remove();
	if ( lbPrev ) lbNote( '‹ ' + t( 'Tagasi' ), () => lbPrev() ).classList.add( 'pp-back' );
	if ( ! P ) { lbNote( t( 'Mängijat ei leitud.' ) ); return; }
	// the page itself: src/profile-page.js. Boards the game no longer has (a renamed zone) are left out
	const rows = new Map( P.rows.map( r => [ r.board, r ] ) ), d = game.data;
	playerPage( lbEl(), P, { avatar: avatarSVG( avatarOf( P.username, store ) ), badges: podiumBadges( P ), boardInfo, openBoard, carName, specOf, mine: P.username === account.user,
		editEmblem: () => showView( 'emblem', { push: true } ), viewsAll: d ? viewsAll( d ) : 0, tokensAll: tokensAll(), distAll: DISTRICTS.length } );
	const into = mkEl( 'div', 'pp-boards' ); let any = false;
	for ( const [ group, ids ] of allBoards() ) {

		const mine = ids.filter( id => rows.has( id ) );
		if ( ! mine.length ) continue;
		const G = mkEl( 'div', 'pp-group' ); lbHead( group, G ); any = true;
		for ( const id of mine ) { const r = rows.get( id ), info = boardInfo( id ); lbLine( r.rank, info.name, info.fmt( r.v ), [ carName( r.car ), `${r.rank}/${r.n}` ].filter( Boolean ).join( ' | ' ), false, () => openBoard( id ), r.assist, G ); }
		into.append( G );

	}

	lbEl().append( mkEl( 'h3', 'pp-h', t( 'Kohad edetabelites' ) ) );
	if ( any ) lbEl().append( into ); else lbNote( t( 'Sellel mängijal pole veel tulemusi.' ) );

}
let lbPrevSub = null;

// ---------- language ----------
function applyLang() {

		localize();
	refreshUI();
	refreshAccount();
	if ( menuView === 'modes' ) buildModeList( false );
	if ( menuView === 'boards' ) lbRedraw();
	if ( menuView === 'home' && hub ) hub.home();
	if ( menuView === 'career' && hub ) setCareerTab( careerTab );
	for ( const el of document.querySelectorAll( '[data-mp] .ctl button' ) ) el.setAttribute( 'aria-label', t( { prev: 'Eelmine lugu', play: 'Esita / paus', next: 'Järgmine lugu', shuf: 'Juhuslik järjestus', list: 'Esitusloend' }[ el.dataset.a ] ) );
	for ( const el of document.querySelectorAll( '[data-mp]' ) ) { el.querySelector( '.pl h4' ).textContent = t( 'Esitusloend' ); el.querySelector( '.sk' ).setAttribute( 'aria-label', t( 'Loo asukoht' ) ); el.querySelector( '.vl' ).setAttribute( 'aria-label', t( 'Muusika' ) ); }
	updateMiniPlayer();
	placePill();

}
if ( document.fonts ) document.fonts.ready.then( () => placePill() );


// ---------- input ----------
const keys = new Set();
const touch = { left: false, right: false, gas: false, brake: false, hand: false, nitro: false, steer: 0, steerOn: false };
const ctl = { throttle: 0, brake: 0, steer: 0, handbrake: false, spin: false, clutch: false, nitro: 0, wheel: false };

addEventListener( 'pointerdown', () => audio.unlock() );
window.loadScreen.press = () => audio.unlock(); // a key or a tap on the loading screen counts for the sound too
addEventListener( 'pointerup', () => audio.unlock() ); // touch screens only count the lift of the finger as a gesture
addEventListener( 'keydown', e => {

	audio.unlock();
	if ( gating ) { e.preventDefault(); return; }
	if ( replay ) { replayKey( e.code ); e.preventDefault(); return; }
	if ( photo ) {

		if ( e.code === 'Escape' || e.code === 'KeyV' ) photoMode( false );
		else if ( e.code === 'Enter' || e.code === 'Space' ) photoSave();
		else keys.add( e.code );
		e.preventDefault();
		return;

	}

	if ( mapOpen ) {

		if ( e.code === 'Escape' || CTL.actionsOfKey( e.code ).includes( 'map' ) ) closeMap();
		else if ( e.code === 'Enter' || e.code === 'Space' ) { const p = big.toEN( big.w / 2, big.h / 2 ); mapTrip( p.E, p.N ); }
		else if ( e.code === 'Equal' || e.code === 'NumpadAdd' || e.code === 'KeyE' ) big.zoomAt( 0.7 );
		else if ( e.code === 'Minus' || e.code === 'NumpadSubtract' || e.code === 'KeyQ' ) big.zoomAt( 1 / 0.7 );
		else keys.add( e.code );
		e.preventDefault();
		return;

	}

	if ( inMenu || paused ) {

		if ( shopCard.open && ( e.repeat || shopCard.fresh ) ) { e.preventDefault(); return; } // still held from the drive in
		const m = { ArrowUp: - 1, ArrowDown: 1, KeyW: - 1, KeyS: 1 }[ e.code ];
		if ( m || { ArrowLeft: 1, ArrowRight: 1, KeyA: 1, KeyD: 1 }[ e.code ] ) navKeys( true );
		if ( m ) { moveDir( 0, m ); e.preventDefault(); return; }
		const s = { ArrowLeft: - 1, ArrowRight: 1, KeyA: - 1, KeyD: 1 }[ e.code ];
		if ( s ) { navSide( s ); e.preventDefault(); return; }
		if ( e.code === 'Enter' || e.code === 'Space' ) { navOk(); e.preventDefault(); return; }
		const sec = { KeyQ: - 1, KeyE: 1 }[ e.code ], tb = { PageUp: - 1, PageDown: 1, BracketLeft: - 1, BracketRight: 1 }[ e.code ];
		if ( sec && inMenu && ! paused ) { cycleSection( sec ); e.preventDefault(); return; }
		if ( sec || tb ) { cycleTabs( sec || tb ); e.preventDefault(); return; }
		if ( e.code === 'Escape' && paused ) pauseBack();
		else if ( e.code === 'Escape' && inMenu && menuView !== 'home' ) menuBack();
		return;

	}

	if ( drone.on && droneKeyDown( e ) ) { e.preventDefault(); return; }
	keys.add( e.code );
	const acts = CTL.actionsOfKey( e.code );
	if ( acts.length || [ 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space' ].includes( e.code ) ) e.preventDefault();
	if ( e.repeat || ! started ) return;
	if ( e.code === 'Escape' ) setPaused( true );
	// the button map (src/controls.js, Seaded > Kontroller)
	for ( const a of acts ) keyAction( a );

} );
// a pressed action (keys and pad alike); the held ones (gas, brake, steering, handbrake, nitro, wheelspin, clutch) are read in readInput
function keyAction( a ) {

	if ( a === 'pause' ) setPaused( true );
	else if ( a === 'up' ) { if ( ! ( offroad && vehicle.auto && offroad.press( 1 ) ) ) vehicle.shift( 1 ); } // (a 4x4 with the automatic box: the two gear buttons are the tyres' air)
	else if ( a === 'down' ) { if ( ! ( offroad && vehicle.auto && offroad.press( - 1 ) ) ) vehicle.shift( - 1 ); }
	else if ( a === 'box' ) { cycle( 'box', 1 ); toast( t( OPTS.box.names[ OPTS.box.values.indexOf( S.aid.box ) ] ) ); }
	else if ( a === 'cam' ) { if ( drone.following ) droneView(); else cycleCam(); }
	else if ( a === 'drone' ) { if ( ! zooTrain.riding ) droneKey(); }
	else if ( a === 'reset' ) { if ( zooTrain.riding ) { zooAct(); return; } if ( offroad && offroad.reset() ) return; rewind(); achEv( 'reset' ); }
	else if ( ( a === 'horn' || a === 'hop' || a === 'airhorn' ) && ! zooTrain.riding && rescue.key( a ) ) { if ( a !== 'hop' ) achEv( 'horn' ); }
	else if ( a === 'horn' ) { if ( zooTrain.riding ) { zooTrain.whistle(); return; } audio.horn(); achEv( 'horn' ); concert.cheer(); kiik.cheer(); }
	else if ( a === 'seat0' ) { if ( cockpitView() ) { S.seat[ car.id ] = [ 0, 0 ]; store.set( 'seat', S.seat ); toast( t( 'Iste algasendis' ) ); } }
	else if ( a === 'fps' ) $( 'fps' ).style.display = $( 'fps' ).style.display === 'none' ? 'block' : 'none';
	else if ( a === 'map' ) openMap();
	else if ( a === 'photo' ) photoMode( true );
	else if ( a === 'replay' ) replayOpen( 'key' );
	else if ( ( a === 'next' || a === 'prev' || a === 'play' ) && gigHolds() ) return;
	else if ( a === 'next' ) audio.nextTrack( true );
	else if ( a === 'prev' ) audio.prevTrack();
	else if ( a === 'play' ) audio.togglePlay();
	else if ( a === 'bug' ) devOpen();
	else if ( a === 'hop' ) hopTry();

}
// the thrusters' jump (Martin, 16 Dec 2026, the Tesla Roadster): up about 5 m, a barrel roll, down on the thrusters (drive.js
// jetStep). It shares the thrusters' air tank with the rear thrust and takes HOP_COST of it; on the ground only.
const HOP_COST = 0.45;
let hopToast = 0, tpHopOn = false;
const _jetP = new THREE.Vector3();
function hopTry() {

	if ( ! vehicle.spec.jets || ! started || inMenu || paused || mapOpen || photo || game.hold || game.cine || vehicle.hop ) return;
	if ( vehicle.wheels.filter( w => w.contact ).length < 2 ) return;
	if ( NOS.tank < HOP_COST ) { if ( performance.now() - hopToast > 2500 ) { hopToast = performance.now(); toast( t( 'Õhupaagis pole hüppeks küllalt: driftimine ja hüpped täidavad' ) ); } return; }
	NOS.tank -= HOP_COST;
	ctl.hopGo = true;

}
// F1: the controls page, from anywhere (driving: the pause menu's "Kontroller"; menu: Seaded > Kontroller)
addEventListener( 'keydown', e => {

	if ( e.code !== 'F1' || ctlUI.waiting ) return;
	e.preventDefault(); e.stopImmediatePropagation();
	openControls();

}, true );
addEventListener( 'keyup', e => keys.delete( e.code ) );
addEventListener( 'blur', () => { if ( rpRec ) replayRecStop( false ); if ( window.loadScreen.open ) for ( const c of keys ) window.loadScreen.held.add( c ); keys.clear(); rumbleStop(); if ( window.loadScreen.open ) return; /* the loading screen's frame took the keyboard */ if ( started && ! inMenu && ! paused && ! mapOpen && ! photo && ! replay ) setPaused( true ); } );

// the garage: A held for 2 s drives off with the car on the turntable, wherever the focus is (Martin, 9 Dec 2026).
// The drive button fills up while it is held; letting go before that does nothing more than the press did.
const HOLD_MS = 2000;
let holdT0 = 0;
function garageHold( down, fresh, now ) {

	const btn = $( 'g-go' ), here = inMenu && ! paused && menuView === 'garage';
	if ( fresh && here ) holdArmed = true; // only a press made in the garage counts (not A still held from the pause menu)
	if ( ! down ) holdArmed = false;
	const on = down && holdArmed && here && carOpen( viewId() );
	if ( ! on ) { if ( holdT0 ) { holdT0 = 0; btn.classList.remove( 'holding' ); btn.style.removeProperty( '--hold' ); } return; }
	if ( ! holdT0 ) { holdT0 = now; btn.classList.add( 'holding' ); }
	const k = Math.min( 1, ( now - holdT0 ) / HOLD_MS );
	btn.style.setProperty( '--hold', ( k * 100 ).toFixed( 1 ) + '%' );
	if ( k >= 1 ) { holdT0 = 0; btn.classList.remove( 'holding' ); btn.style.removeProperty( '--hold' ); holdArmed = false; garageGo(); }

}
let holdArmed = false;
const padPrev = {};
let padNavT = 0, padHeld = 0, padSeen = false, padLast = null, wheelTold = false;
function pollPad( dt ) {

	let all = navigator.getGamepads ? navigator.getGamepads() : []; if ( vr ) all = vr.pads( all );
	if ( ! wheelTold && ! CTL.wheelCfg() && [ ...all ].some( g => g && g.connected && CTL.looksLikeWheel( g ) ) ) { wheelTold = true; toast( t( 'Rool leitud: seadista see Seaded › Kontroller › Rool ja pedaalid' ) ); }
	const gp = CTL.pickPad( all ); // never the wheel or the pedals (src/controls.js)
	if ( ! gp ) return null;
	if ( ! padSeen ) { padSeen = true; toast( t( 'Pult ühendatud' ) ); }
	const b = i => gp.buttons[ i ] || { value: 0, pressed: false };
	const edge = i => { const p = b( i ).pressed, was = padPrev[ i ]; padPrev[ i ] = p; return p && ! was; };
	const ev = {};
	for ( const i of [ 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15 ] ) ev[ i ] = edge( i );
	padLast = gp;
	if ( loadScreen.open ) return null; // the loading screen reads the D-pad itself (the hints); nothing behind it may move
	if ( ctlUI.pad( gp ) ) return null; // the controls page waits for a button: nothing else reads the pad meanwhile

	// replay: A plays / holds, X speed, Y the frame, LB / RB the camera, Back turns the phone, the stick or the D-pad winds, D-pad up / down the cut's start / end, B / Start close
	if ( replay ) {

		const ax = Math.abs( gp.axes[ 0 ] || 0 ) > 0.25 ? gp.axes[ 0 ] : ( gp.buttons[ 15 ] && gp.buttons[ 15 ].pressed ? 1 : 0 ) - ( gp.buttons[ 14 ] && gp.buttons[ 14 ].pressed ? 1 : 0 );
		if ( ax ) replaySeek( replay.t + ax * dt * 4 );
		{ const dz = v => Math.abs( v ) < 0.15 ? 0 : v, zi = ( gp.buttons[ 7 ] || { value: 0 } ).value, zo = ( gp.buttons[ 6 ] || { value: 0 } ).value; replayOrbit( - dz( gp.axes[ 2 ] || 0 ) * dt * 1.6, - dz( gp.axes[ 3 ] || 0 ) * dt, Math.exp( ( zo - zi ) * dt * 1.4 ) ); }
		if ( ev[ 0 ] ) replayKey( 'Space' ); else if ( ev[ 2 ] ) replayKey( 'KeyS' ); else if ( ev[ 3 ] ) replayKey( 'KeyF' ); else if ( ev[ 4 ] || ev[ 5 ] ) replayKey( 'KeyC' ); else if ( ev[ 8 ] ) replayKey( 'KeyV' ); else if ( ev[ 12 ] ) replayKey( 'KeyI' ); else if ( ev[ 13 ] ) replayKey( 'KeyO' ); else if ( ev[ 1 ] || ev[ 9 ] ) replayClose();
		return null;

	}
	if ( drone.on && ! paused && ! inMenu && ! mapOpen && ! photo && dronePad( gp, ev, dt ) ) return null;
	// photo mode (16 Dec 2026): either stick orbits, LT / RT zoom, A saves, B / Start / the photo button close
	if ( photo ) {

		const dz = v => Math.abs( v ) < 0.15 ? 0 : v;
		const sx = dz( gp.axes[ 0 ] || 0 ) + dz( gp.axes[ 2 ] || 0 ), sy = dz( gp.axes[ 1 ] || 0 ) + dz( gp.axes[ 3 ] || 0 );
		photo.yaw -= sx * dt * 1.6;
		photo.pitch = Math.max( - 0.05, Math.min( 1.4, photo.pitch - sy * dt * 1.0 ) );
		const zi = ( gp.buttons[ 7 ] || { value: 0 } ).value, zo = ( gp.buttons[ 6 ] || { value: 0 } ).value;
		if ( zi > 0.05 || zo > 0.05 ) photo.dist = Math.max( 3.2, Math.min( 60, photo.dist * Math.exp( ( zo - zi ) * dt * 1.4 ) ) );
		if ( ev[ 0 ] ) photoSave();
		else if ( ev[ 1 ] || ev[ 9 ] || CTL.padPressed( ev, 'photo' ) ) photoMode( false );
		return null;

	}

	if ( mapOpen ) {

		const lx = gp.axes[ 0 ] || 0, ly = gp.axes[ 1 ] || 0;
		const dz = v => Math.abs( v ) < 0.15 ? 0 : v;
		if ( dz( lx ) || dz( ly ) ) { big.pan( - dz( lx ) * 700 * dt, - dz( ly ) * 700 * dt ); hov.by = 'cross'; }
		const zi = ( gp.buttons[ 7 ] || { value: 0 } ).value, zo = ( gp.buttons[ 6 ] || { value: 0 } ).value;
		if ( zi > 0.05 || zo > 0.05 ) big.zoomAt( Math.exp( ( zo - zi ) * dt * 2.5 ) );
		if ( ev[ 0 ] ) { const p = big.toEN( big.w / 2, big.h / 2 ); mapTrip( p.E, p.N ); }
		if ( ev[ 1 ] || ev[ 3 ] || ev[ 8 ] || ev[ 9 ] || CTL.padPressed( ev, 'map' ) ) closeMap();
		return null;

	}

	if ( inMenu || paused ) {
		if ( shopCard.open && shopCard.fresh ) return null; // still held from the drive in
		const ly = gp.axes[ 1 ] || 0, lx = gp.axes[ 0 ] || 0;
		let v = ev[ 12 ] ? - 1 : ev[ 13 ] ? 1 : 0, h = ev[ 14 ] ? - 1 : ev[ 15 ] ? 1 : 0;
		// the stick and a held D-pad: one step at once, then again after 0.38 s and every 0.13 s while held
		const now = performance.now(), sv = Math.abs( ly ) > 0.6 && Math.abs( ly ) >= Math.abs( lx ) ? Math.sign( ly ) : gp.buttons[ 12 ]?.pressed ? - 1 : gp.buttons[ 13 ]?.pressed ? 1 : 0;
		const sh = sv ? 0 : Math.abs( lx ) > 0.6 ? Math.sign( lx ) : gp.buttons[ 14 ]?.pressed ? - 1 : gp.buttons[ 15 ]?.pressed ? 1 : 0;
		const held = sv * 2 + sh;
		if ( ! held ) padNavT = 0, padHeld = 0;
		else if ( held !== padHeld ) { padHeld = held; padNavT = now + 380; if ( ! v && ! h ) { v = sv; h = sh; } }
		else if ( now >= padNavT ) { padNavT = now + 130; v = sv; h = sh; }
		else if ( v || h ) { v = 0; h = 0; } // the D-pad edge of a step already taken
		if ( v || h || ev[ 0 ] ) navKeys( true );
		if ( v ) moveDir( 0, v );
		if ( h ) navSide( h );
		if ( ev[ 0 ] ) { audio.unlock(); navOk(); }
		garageHold( b( 0 ).pressed, ev[ 0 ], now );
		// main menu: LB / RB walk the sections, LT / RT the tabs inside one. Pause menu: LB / RB are its tabs
		const menu = inMenu && ! paused;
		if ( ev[ 4 ] ) menu ? cycleSection( - 1 ) : cycleTabs( - 1 );
		if ( ev[ 5 ] ) menu ? cycleSection( 1 ) : cycleTabs( 1 );
		if ( ev[ 6 ] && menu ) cycleTabs( - 1 );
		if ( ev[ 7 ] && menu ) cycleTabs( 1 );
		if ( ev[ 1 ] && paused ) pauseBack();
		else if ( ev[ 9 ] && paused ) setPaused( false );
		else if ( ev[ 1 ] && inMenu && menuView !== 'home' ) menuBack();
		return null;

	}

	// the button map (src/controls.js). Default Xbox layout (Martin, 11 Dec 2026): A handbrake, B wheelspin, X / Y gears, LB nitro,
	// RB camera, R3 clutch, D-pad up back on the road, D-pad left / right music, Back map, Start pause (D-pad down: the offer below)
	if ( CTL.padPressed( ev, 'pause' ) ) { setPaused( true ); return null; }
	if ( CTL.padPressed( ev, 'map' ) ) { openMap(); return null; }
	for ( const a of [ 'up', 'down', 'cam', 'reset', 'horn', 'box', 'photo', 'drone', 'fps', 'next', 'prev', 'play', 'bug', 'hop' ] ) if ( CTL.padPressed( ev, a ) ) keyAction( a );
	if ( ev[ 13 ] && ulId && ulAct ) tryUnlock(); // D-pad down: try the car that was just unlocked (free roam only)
	else if ( ev[ 13 ] && zooShown ) zooAct(); // the zoo's train: on and off
	else if ( ev[ 13 ] && career.hasOffer() ) career.act(); // or take what the career offers (start an event, a delivery)
	return gp;

}

// Nitro (11 Dec 2026, a player: "nitro too"; Martin: everywhere, races included, LB on the pad). A tank of about 3 s of full
// boost (+45 % engine torque, drive.js), only with the throttle down and not in reverse. It fills while driving: slowly with
// time, faster in a drift and in the air. Starts full; a trip across the map or a respawn leaves it as it was.
var NOS = { tank: 1, on: 0, was: false, k: 0 }; // var: openMenu may run before this line
const NOS_SECS = 3.2, NOS_FILL = { time: 0.012, drift: 0.07, air: 0.16 };
function nitroOff() { if ( ! NOS ) return; if ( NOS.was ) audio.nitro( false ); NOS.was = false; NOS.on = 0; if ( car && car.nitro ) car.nitro( 0 ); }
function nitroStep( dt, held ) {

	const go = held && NOS.tank > 0.01 && ctl.throttle > 0.3 && vehicle.gear !== - 1 && ! game.hold && ! game.cine && started && ! inMenu && ! ( game.run && game.run.type === 'drag' ) && ! vehicle.spec.tall && ! vehicle.spec.tyre; // (no nitro in a fire engine or an ambulance; a drag race is hand shifts only)
	NOS.on = go ? Math.min( 1, NOS.on + dt / 0.15 ) : Math.max( 0, NOS.on - dt / 0.2 );
	if ( NOS.on > 0 ) NOS.tank = Math.max( 0, NOS.tank - dt * NOS.on / NOS_SECS );
	else if ( ! held && dt > 0 && Math.abs( vehicle.speed ) > 3 ) {

		const air = vehicle.wheels.every( w => ! w.contact ) ? 1 : 0, drift = Math.abs( vehicle.speed ) > 8 ? vehicle.drift || 0 : 0;
		NOS.tank = Math.min( 1, NOS.tank + dt * ( NOS_FILL.time + NOS_FILL.drift * drift + NOS_FILL.air * air ) );

	}

	if ( go && ! NOS.was ) audio.nitro( true );
	if ( ! go && NOS.was ) audio.nitro( false );
	if ( held && ! go && ! NOS.was && NOS.tank <= 0.01 && performance.now() - NOS.k > 2500 ) { NOS.k = performance.now(); toast( t( 'Nitro on tühi: driftimine ja hüpped täidavad' ) ); }
	NOS.was = go;
	if ( car && car.nitro ) car.nitro( NOS.on );
	return NOS.on;

}

// an H-pattern shifter: the car takes the gate the lever is in, between two gates it is in neutral (not in a drag race, which
// grades every change). Only a move of the lever does anything, so paddles work beside it.
let leverWas = null;
function leverTo( g ) {

	if ( g === leverWas ) return;
	const first = leverWas === null, drag = game.run && game.run.type === 'drag';
	leverWas = g;
	if ( ( first || drag ) && g === 0 ) return;
	if ( vehicle.auto ) { if ( g ) toast( t( 'Käigukang töötab manuaalkastiga: vali see Seaded, Juhiabid' ) ); return; }
	if ( g !== vehicle.gear ) vehicle.shift( g - vehicle.gear );

}

function readInput( dt ) {

	const k = id => CTL.keyHeld( keys, id );
	let gas = k( 'gas' ) || touch.gas ? 1 : 0;
	let brk = k( 'brake' ) || touch.brake ? 1 : 0;
	let steer = ( k( 'left' ) || touch.left ? 1 : 0 ) - ( k( 'right' ) || touch.right ? 1 : 0 );
	let hand = k( 'hand' ) || touch.hand;
	let nos = k( 'nitro' ) || touch.nitro, spin = k( 'spin' ), clutch = k( 'clutch' );
	let analog = false;
	if ( touch.steerOn ) { steer = touch.steer; analog = true; }

	const gp = pollPad( dt );
	if ( gp ) {

		// the stick and the triggers go through the player's dead zone, full point and curve (Seaded > Kontroller > Pult)
		// and its smoothing and high-speed calm (23 Dec 2026, Martin: the pad steers too sharply). A slide or the handbrake gives
		// the full lock back, as on keys. Keys and the touch slider win while the stick rests.
		const free = hand || CTL.padValue( gp, 'hand' ) > 0.5 ? 1 : Math.min( 1, Math.max( 0, ( ( vehicle.drift || 0 ) - 0.1 ) / 0.2 ) );
		if ( steer && ! CTL.padSteer( gp.axes[ 0 ] || 0 ) ) CTL.padSteerReset();
		else { const ps = CTL.padSteerStep( gp.axes[ 0 ] || 0, dt, Math.abs( vehicle.speed || 0 ) * 3.6, free ); if ( ps ) { steer = ps; analog = true; } }

		// right stick: look around the car
		const rx = gp.axes[ 2 ] || 0, ry = gp.axes[ 3 ] || 0, rd = 0.15;
		const ra = v => Math.abs( v ) < rd ? 0 : Math.sign( v ) * ( ( Math.abs( v ) - rd ) / ( 1 - rd ) ) ** 1.5;
		washRaw.lookX = ra( rx ); washRaw.lookY = ra( ry ); // (the pressure gun's aim in a self-service wash)
		if ( ( ra( rx ) || ra( ry ) ) && ! wash.gun ) orbitBy( - ra( rx ) * 3.2 * dt, - ra( ry ) * 1.6 * dt );
		const b = i => gp.buttons[ i ] || { value: 0, pressed: false };
		if ( b( 10 ).pressed || b( 11 ).pressed ) { orbit.yaw = 0; orbit.pitch = 0; }
		const pv = id => CTL.padValue( gp, id );
		gas = Math.max( gas, CTL.padGas( gp ) );
		brk = Math.max( brk, CTL.padBrake( gp ) ); // default curve 1.8: the wheels lock near half the brake force
		if ( pv( 'hand' ) > 0.5 ) hand = true;
		if ( pv( 'nitro' ) > 0.5 ) nos = true;
		if ( pv( 'spin' ) > 0.5 ) spin = true;
		if ( pv( 'clutch' ) > 0.5 ) clutch = true;
		// a key action put on the pad's left / right steering cannot be: the stick steers

	} else CTL.padSteerReset();

	// a steering wheel and pedals (calibrated in Seaded > Kontroller > Rool ja pedaalid): the wheel steers 1:1 against the set
	// lock, the pedals are analog, its buttons drive any action
	const wh = CTL.wheelRead();
	let wheelOn = false;
	if ( wh ) {

		wheelOn = true;
		steer = wh.steer; analog = true;
		gas = Math.max( gas, wh.gas );
		brk = Math.max( brk, wh.brake );
		if ( wh.clutch > 0.5 || wh.held( 'clutch' ) ) clutch = true;
		if ( wh.hand > 0.3 || wh.held( 'hand' ) ) hand = true;
		if ( wh.held( 'nitro' ) ) nos = true;
		if ( wh.held( 'spin' ) ) spin = true;
		if ( wh.pressed( 'pause' ) ) setPaused( ! paused );
		else if ( paused || mapOpen ) { /* the rest only while driving */ }
		else if ( wh.pressed( 'map' ) ) openMap();
		else for ( const a of [ 'up', 'down', 'cam', 'reset', 'horn', 'box', 'next', 'prev', 'hop' ] ) if ( wh.pressed( a ) ) keyAction( a );
		if ( wh.lever !== null && ! paused && ! mapOpen ) leverTo( wh.lever );

	}

	const rate = ( cur, target, up, down ) => cur + Math.max( - down * dt, Math.min( up * dt, target - cur ) );
	ctl.throttle = rate( ctl.throttle, gas, 4, 8 );
	ctl.brake = rate( ctl.brake, brk, 5, 10 );
	// keys are all or nothing: a player found the car twitchy on the keyboard (Martin, 15 Dec 2026). A key now winds the
	// wheel in over about a third of a second (was a seventh) and, at speed, only so far: full lock up to 40 km/h, 55 % from
	// 140 km/h. Held handbrake or a slide that is on gives the full lock back, so drifts and counter-steer keep their range.
	let kbSteer = steer;
	if ( ! analog ) {

		const kmh = Math.abs( vehicle.speed || 0 ) * 3.6, sliding = hand || ( vehicle.drift || 0 ) > 0.3;
		kbSteer = steer * ( sliding ? 1 : 1 - 0.45 * Math.min( 1, Math.max( 0, ( kmh - 40 ) / 100 ) ) );

	}
	ctl.steer = analog ? steer : rate( ctl.steer, kbSteer, Math.sign( kbSteer ) && Math.sign( kbSteer ) !== Math.sign( ctl.steer ) ? 8 : 3.2, 7 );
	ctl.handbrake = hand;
	ctl.spin = spin; // wheelspin: traction control and the soft wheelspin limit let go while held (drive.js)
	ctl.clutch = clutch; // the clutch pedal: the engine revs free, let go from high revs = a clutch kick
	ctl.nitro = nitroStep( dt, nos );
	{ const y = gp && vehicle.spec.moto ? gp.axes[ 1 ] || 0 : 0, a = Math.abs( y ); ctl.lean = a < 0.2 ? 0 : Math.sign( y ) * Math.min( 1, ( a - 0.2 ) / 0.7 ); } // the left stick up and down: the rider's weight ahead and back (moto.js)
	ctl.wheelie = nos && !! vehicle.spec.moto; // a motorcycle has no nitro: the button lifts the front wheel (moto.js)
	ctl.analog = analog; // pad stick or touch slider (keys and touch buttons are all-or-nothing)
	ctl.wheel = wheelOn; // a real wheel: no extra softening of small inputs at speed (drive.js hsExpo is for the stick)
	// the start of a circuit or a sprint: through the countdown the clutch is held out on the handbrake, so the throttle revs
	// the engine and the revs at LÄKS decide the start (src/launch.js). Everything else held on a line keeps the throttle cut.
	const lr = game.run, racing = lr && ( lr.type === 'circuit' || lr.type === 'sprint' || lr.type === 'drag' ) && ! game.cine;
	if ( game.hold && racing && lr.state === 'count' ) { ctl.clutch = true; ctl.handbrake = true; ctl.nitro = 0; ctl.brake = 0; launch.hold( dt, vehicle ); }
	else if ( game.hold ) { ctl.throttle = 0; ctl.handbrake = true; ctl.nitro = 0; launch.reset(); }
	else { if ( launch.on ) { if ( racing ) { const g = launch.go(); if ( g && lr.type === 'drag' ) game.drag.launched( g.kind ); } else launch.reset(); } launch.step( dt ); }
	if ( lr && lr.type === 'drag' && lr.aim !== undefined && ! game.hold && ! hand && Math.abs( kbSteer ) < 0.02 ) ctl.steer = lr.aim; // hands off: it keeps its lane
	ctl.launchSpin = launch.spin; ctl.launchBog = Math.max( launch.bog, lr && lr.type === 'drag' ? lr.cut || 0 : 0 ); ctl.launchBoost = launch.boost;
	// at a viewpoint the car just stands on the handbrake. No brake input: standing still it would select reverse and the engine
	// would rev against the handbrake (what used to be heard); the engine is also muted for the length of the shot
	if ( game.cine ) { ctl.throttle = 0; ctl.brake = 0; ctl.handbrake = true; ctl.steer = 0; ctl.nitro = 0; ctl.clutch = false; }
	// a car with thrusters (the Tesla Roadster, spec.jets): the nitro button and tank drive the rear thrust (drive.js jetStep)
	// instead of extra engine torque
	if ( vehicle.spec.jets ) { ctl.jet = ctl.nitro; ctl.nitro = 0; } else ctl.jet = 0;
	// an empty tank (free roam only): the car creeps on its reserve, 30 km/h at most, so the next station can always be reached
	if ( game.empty && ! game.run && vehicle.gear !== - 1 ) ctl.throttle = Math.abs( vehicle.speed ) * 3.6 > 30 ? 0 : Math.min( ctl.throttle, 0.45 );
	// a self-service wash: the car stands while the player aims the gun; the steering turns the view, the throttle ends it
	if ( zooTrain.riding ) { washRaw.throttle = rate( washRaw.throttle, gas, 4, 8 ); washRaw.brake = rate( washRaw.brake || 0, brk, 5, 10 ); } else { washRaw.throttle = ctl.throttle; washRaw.brake = ctl.brake; } // (the train's pedals ramp on their own: the car's are held at nought below)
	washRaw.steer = ctl.steer; washRaw.handbrake = hand;
	if ( zooTrain.riding ) { ctl.throttle = 0; ctl.brake = 0; ctl.handbrake = true; ctl.steer = 0; ctl.nitro = 0; ctl.clutch = false; } // on the zoo's train: the car waits, washRaw drives the train
	if ( wash.gun ) { ctl.throttle = 0; ctl.brake = 0; ctl.handbrake = true; ctl.steer = 0; ctl.nitro = 0; ctl.clutch = false; }
	game.gas = ctl.throttle; game.brk = ctl.brake; game.nitro = NOS.on;
	return ctl;

}

for ( const pad of document.querySelectorAll( '#touch .pad' ) ) {

	const k = pad.dataset.k;
	const on = e => {

		e.preventDefault();
		pad.classList.add( 'on' );
		audio.unlock();
		if ( k === 'up' ) vehicle.shift( 1 );
		else if ( k === 'down' ) vehicle.shift( - 1 );
		else if ( k === 'hop' ) hopTry();
		else touch[ k ] = true;

	};

	const off = e => { e.preventDefault(); touch[ k ] = false; pad.classList.remove( 'on' ); };
	pad.addEventListener( 'pointerdown', on );
	pad.addEventListener( 'pointerup', off );
	pad.addEventListener( 'pointercancel', off );
	pad.addEventListener( 'pointerleave', off );

}

if ( isTouch ) document.body.classList.add( 'touch' );
{

	// steering zone: slide the thumb left and right
	const z = $( 'steer' ), knob = z.firstElementChild;
	let id = null, x0 = 0;
	// the knob travels exactly to the ends of the drawn track (72 px knob + 6 px gap each side inside the 84 px tall pill)
	const set = v => { touch.steer = v; const r = Math.max( 0, ( z.clientWidth - 84 ) / 2 ); knob.style.transform = `translateX(${ ( - v * r ).toFixed( 0 ) }px)`; };
	z.addEventListener( 'pointerdown', e => { e.preventDefault(); id = e.pointerId; x0 = e.clientX; touch.steerOn = true; set( 0 ); try { z.setPointerCapture( id ); } catch { /* old browsers */ } audio.unlock(); } );
	z.addEventListener( 'pointermove', e => { if ( e.pointerId !== id ) return; const d = Math.max( - 1, Math.min( 1, ( e.clientX - x0 ) / 70 ) ); set( - Math.sign( d ) * Math.abs( d ) ** 1.3 ); } );
	const end = e => { if ( e.pointerId !== id ) return; id = null; touch.steerOn = false; set( 0 ); };
	z.addEventListener( 'pointerup', end ); z.addEventListener( 'pointercancel', end );

}

// ---------- mouse / touch: look around the car while driving, turn the car in the showroom ----------
const canvasEl = $( 'c' );
const drag = { id: null, x: 0, y: 0 };
let showTurn = 0, showIdle = 99, showPitch = 0;
let lookHeld = false; // right mouse button down while driving: the mouse turns the camera around the car
canvasEl.addEventListener( 'pointerdown', e => {

	if ( drag.id !== null && e.pointerType !== 'mouse' ) return;
	drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY;
	try { canvasEl.setPointerCapture( e.pointerId ); } catch { /* old browsers */ }

} );
const endDrag = e => { if ( e.pointerId === drag.id ) drag.id = null; };
canvasEl.addEventListener( 'pointerup', endDrag );
canvasEl.addEventListener( 'pointercancel', endDrag );
// the v4 garage screen lies over the canvas, so a drag on the car never reached it (Martin, 15 Dec 2026: "turn the car in the
// garage with the mouse"): a press on the garage's free space (no button, panel, card or field under it) turns the car too
addEventListener( 'pointerdown', e => {

	if ( ! inMenu || ! onTable() || e.button > 0 || drag.id !== null ) return;
	const g = e.target.closest && e.target.closest( '#v-garage, .sk-stage' );
	if ( ! g || e.target.closest( 'button, a, input, select, textarea, label, .panel, #gcars, #glock, #g-go, .opt, [role=button], [tabindex]' ) ) return;
	drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY;
	g.classList.add( 'turning' );
	e.preventDefault();

} );
addEventListener( 'pointerup', e => { endDrag( e ); const g = $( 'v-garage' ); if ( g ) g.classList.remove( 'turning' ); } );
addEventListener( 'pointercancel', e => { endDrag( e ); const g = $( 'v-garage' ); if ( g ) g.classList.remove( 'turning' ); } );
// the right button is the look button, so it must not open the browser's menu over the game
addEventListener( 'contextmenu', e => { if ( ! e.target.closest || ! e.target.closest( 'input, textarea' ) ) e.preventDefault(); } );
for ( const ev of [ 'pointerdown', 'pointerup', 'pointercancel' ] ) addEventListener( ev, e => { if ( e.pointerType === 'mouse' ) lookHeld = ( e.buttons & 2 ) !== 0; } );
addEventListener( 'blur', () => { lookHeld = false; } );
addEventListener( 'pointermove', e => {

	const mouse = e.pointerType === 'mouse';
	if ( mouse ) lookHeld = ( e.buttons & 2 ) !== 0;
	let dx, dy;
	if ( e.pointerId === drag.id ) { dx = e.clientX - drag.x; dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; }
	else if ( mouse && ( lookHeld || drone.piloting && document.pointerLockElement === canvasEl ) ) { dx = e.movementX || 0; dy = e.movementY || 0; }
	else return;
	if ( inMenu ) {

		if ( e.pointerId !== drag.id ) return; // the showroom turns only while dragging
		showTurn += dx * 0.012; showPitch = Math.max( - 0.15, Math.min( 0.5, showPitch + dy * 0.004 ) ); showIdle = 0;
		return;

	}

	if ( replay ) { if ( e.pointerId !== drag.id && ! mouse ) return; if ( mouse && ! e.buttons ) return; replayOrbit( - dx * 0.006, dy * 0.004 ); return; }
	if ( photo ) { if ( e.pointerId !== drag.id && ! mouse ) return; if ( mouse && ! e.buttons ) return; photo.yaw -= dx * 0.006; photo.pitch = Math.max( - 0.05, Math.min( 1.4, photo.pitch + dy * 0.004 ) ); return; }
	if ( paused || ! started ) return;
	if ( drone.piloting ) { const k = mouse ? 0.0026 : 0.006, z = camera.fov / 60; drone.inp.yaw -= dx * k * z; drone.inp.pitch -= dy * k * z * ( droneInv ? - 1 : 1 ); return; }
	// driving: moving the mouse alone does nothing; hold the right button and move to look around the car.
	// A finger swipe on a touch screen still looks around.
	if ( mouse && ! lookHeld ) return;
	const k = mouse ? 0.0045 : 0.009;
	orbitBy( - dx * k, dy * k * 0.7 );

} );

// ---------- audio: MP3 sprites in public/audio (engines per car, CC0 effects from Openverse), synth fallback ----------
const MUSIC = [ 'tln447-1.mp3', 'tln447-2.mp3', 'tln447-3.mp3', 'tln447-4.mp3', 'tln447-5.mp3', 'tln-racing-1.mp3', 'tln-racing-2.mp3', 'tln-racing-3.mp3', 'tln-racing-4.mp3', 'tln-racing-5.mp3', 'tln-racing-6.mp3', 'tln-racing-7.mp3', 'tln-racing-8.mp3', 'tln-racing-9.mp3', 'tln-racing-10.mp3', 'tln-racing-11.mp3', 'tln-racing-12.mp3', 'sumin-exe-r100.mp3', 'sumin-exe-superkuul.mp3', 'sumin-exe-gj.mp3', 'sumin-exe-bisness.mp3', 'sumin-exe-juustuke.mp3', 'sumin-exe-vaata-mind.mp3', 'sumin-exe-nagu-fkn-loom.mp3', 'kopli-co-pilot-mersu-tagaiste.mp3', 'kopli-co-pilot-65.mp3' ];
// Lil Pilla Palla's album "Pillerkaar" joins the list once the player has been to the concert at Lauluväljak (store `gig1`; src/concert.js)
const ALBUM = [ 'pilla-palla', 'kes-aias', 'tuhi-tunn', 'kiik', 'no-cap-loits', 'libahunt', 'ajumada', 'ghostitud', 'cooked', 'suukene' ].map( s => 'lil-pilla-palla-' + s + '.mp3' );
const ALBUM_NAMES = [ 'Pilla Palla', 'Kes aias?', 'Tühi tünn', 'Kiik (feat. Kiigepiiga)', 'No Cap Loits', 'Libahunt', 'Ajumäda', 'Ghostitud', 'Cooked', 'Suukene' ];
if ( store.get( 'gig1', 0 ) ) MUSIC.push( ...ALBUM );
const ARTIST = 'Ace Riker';
// tracks by other artists; everything else is Ace Riker
const artistOf = f => f.startsWith( 'lil-pilla-palla-' ) ? 'Lil Pilla Palla' : f.startsWith( 'sumin-exe-' ) ? 'sumin.exe' : f.startsWith( 'kopli-co-pilot-' ) ? 'Kopli Co-Pilot' : ARTIST;
const TRACK_NAMES = { 'tln447-1.mp3': 'Ülemiste Overdrive', 'tln447-2.mp3': 'Kristiine Sunset', 'tln447-3.mp3': 'Mustamäe Static', 'tln447-4.mp3': 'Kesklinna Cruise', 'tln447-5.mp3': 'Kalamaja Neon', 'tln-racing-1.mp3': 'Lasnamäe Midnight', 'tln-racing-2.mp3': 'Pirita Afterglow', 'tln-racing-3.mp3': 'Viru Rush', 'tln-racing-4.mp3': 'Kadriorg Chrome', 'tln-racing-5.mp3': 'Old Town Redline', 'tln-racing-6.mp3': 'Noblessner Wave', 'tln-racing-7.mp3': 'Olympia Skyline', 'tln-racing-8.mp3': 'Laagri Exit', 'tln-racing-9.mp3': 'Sõpruse Boulevard', 'tln-racing-10.mp3': 'Järvevana Tunnel', 'tln-racing-11.mp3': 'Lilleküla After Hours', 'tln-racing-12.mp3': 'Õismäe Ring', 'sumin-exe-r100.mp3': 'R100', 'sumin-exe-superkuul.mp3': 'Superkuul', 'sumin-exe-gj.mp3': 'GJ', 'sumin-exe-bisness.mp3': 'Bisness', 'sumin-exe-juustuke.mp3': 'Juustuke', 'sumin-exe-vaata-mind.mp3': 'Vaata mind', 'sumin-exe-nagu-fkn-loom.mp3': 'Nagu fkn loom', 'kopli-co-pilot-mersu-tagaiste.mp3': 'Mersu tagaiste', 'kopli-co-pilot-65.mp3': '65' };
ALBUM.forEach( ( f, i ) => { TRACK_NAMES[ f ] = ALBUM_NAMES[ i ]; } );
// Every song its own cover (Martin, 15 Dec 2026): public/music/art/<song>.jpg, one of the game's own cars each, shot on the
// garage turntable (512 px, a soft dark vignette). A new song without one gets the shared cover-1 / cover-2 until it has its own.
const COVERS = [ './music/art/cover-1.jpg', './music/art/cover-2.jpg' ];
const OWN_ART = new Set( MUSIC );
const trackArt = f => f.startsWith( 'lil-pilla-palla-' ) ? './music/art/pillerkaar-' + ( ALBUM.indexOf( f ) % 4 + 1 ) + '.jpg' : OWN_ART.has( f ) ? './music/art/' + f.replace( /\.mp3$/, '.jpg' ) : COVERS[ Math.max( 0, MUSIC.indexOf( f ) ) % COVERS.length ];
let npT = 0;
// now-playing card: slides in, stays ~5 s, then fades out slowly
function showNowPlaying( f, where ) {

	const el = $( 'np' );
	$( 'np-art' ).src = trackArt( f );
	$( 'np-artist' ).textContent = where ? where + ' | ' + artistOf( f ) : artistOf( f );
	$( 'np-title' ).textContent = TRACK_NAMES[ f ] || f;
	el.classList.add( 'on' );
	clearTimeout( npT );
	npT = setTimeout( () => el.classList.remove( 'on' ), 5200 );

}

const clock = s => isFinite( s ) && s > 0 ? Math.floor( s / 60 ) + ':' + String( Math.floor( s % 60 ) ).padStart( 2, '0' ) : '0:00';
function setProgress( el, f, dur ) {

	const sk = el.querySelector( '.sk' ), p = f * 100 + '%';
	sk.style.setProperty( '--p', p );
	el.querySelector( '.t0' ).textContent = clock( f * dur );
	el.querySelector( '.t1' ).textContent = clock( dur );
	const line = el.querySelector( '.line' );
	if ( line ) line.style.setProperty( '--p', p );

}

// At Lauluväljak the players show what the stage plays, not the car's own song, which has stepped back by then (Martin, 25 Dec 2026).
// The stage's song runs on everyone's clock: no skipping, pausing or seeking in it; the volume works (src/concert.js)
let gigSong = null, gigTick = 0;
function gigPlayer() {

	const song = started && ! inMenu && gigAt().k > ( gigSong ? 0.35 : 0.5 ) ? gigAt().now.song : null;
	if ( song !== gigSong ) {

		const left = gigSong && ! song;
		gigSong = song;
		updateMiniPlayer();
		if ( left ) audio.musicLevel(); // a song that ended by the stage left the next one waiting

	} else if ( song && performance.now() - gigTick > 250 ) { gigTick = performance.now(); updateProgress(); }

}

// true (and says so) while the stage holds the player's buttons
function gigHolds() { if ( gigSong ) toast( t( 'Laval praegu' ) + ': ' + ( TRACK_NAMES[ gigSong.f ] || gigSong.name ) ); return !! gigSong; }

function updateProgress() {

	const m = audio.mel, dur = gigSong ? gigSong.dur : m && isFinite( m.duration ) ? m.duration : 0, f = dur ? Math.min( 1, ( gigSong ? gigAt().now.t : m.currentTime ) / dur ) : 0;
	for ( const el of document.querySelectorAll( '[data-mp]' ) ) {

		const sk = el.querySelector( '.sk' );
		if ( sk.dataset.hold ) continue;
		sk.value = Math.round( f * 1000 );
		setProgress( el, f, dur );

	}

}

function updateMiniPlayer() {

	const f = gigSong ? gigSong.f : audio.track, playing = !! gigSong || !! audio.mel && ! audio.mel.paused;
	const hs = $( 'hb-song' );
	if ( hs ) { hs.querySelector( 'b' ).textContent = f ? `${artistOf( f )} | ${TRACK_NAMES[ f ] || f}` : ''; hs.classList.toggle( 'on', !! f && playing ); }
	for ( const el of document.querySelectorAll( '[data-mp]' ) ) {

		el.classList.toggle( 'live', !! gigSong ); el.querySelector( '.sk' ).disabled = !! gigSong;
		if ( f ) { el.querySelector( 'img' ).src = trackArt( f ); el.querySelector( 'small' ).textContent = artistOf( f ); el.querySelector( 'b' ).textContent = TRACK_NAMES[ f ] || f; }
		const play = el.querySelector( '[data-a=play]' );
		if ( play.dataset.on !== String( playing ) ) { play.dataset.on = playing; play.innerHTML = playing ? MPI.pause : MPI.play; }
		el.querySelector( '[data-a=shuf]' ).setAttribute( 'aria-pressed', audio.shuffle );
		el.querySelector( '[data-a=list]' ).setAttribute( 'aria-pressed', el.classList.contains( 'list' ) );
		const tog = el.querySelector( '.tog' );
		if ( tog ) { const max = el.classList.contains( 'max' ); tog.innerHTML = max ? MPI.close : MPI.open; tog.setAttribute( 'aria-label', t( max ? 'Pisenda' : 'Suurenda' ) ); }
		// the playlist: every song in album order, the one playing marked
		const rows = el.querySelector( '.rows' );
		if ( ! rows.childElementCount ) rows.innerHTML = MUSIC.map( ( m, i ) => `<button${el.id === 'mp' ? ' tabindex="-1"' : ' class="nav"'} data-f="${m}"><img alt="" loading="lazy" src="${trackArt( m )}"><span>${TRACK_NAMES[ m ] || m}<i>${artistOf( m )}</i></span><em>${String( i + 1 ).padStart( 2, '0' )}</em></button>` ).join( '' );
		for ( const r of rows.children ) r.classList.toggle( 'on', r.dataset.f === f );

	}

	updateProgress();

}
const audio = {
	ctx: null, muted: S.muted, bufs: {}, engine: null,
	// the browser keeps sound shut until a key press or click: a context made without one stays suspended,
	// so every gesture (and the loading screen gate) calls this again and wakes the context and the music
	running() { return !! this.ctx && this.ctx.state === 'running' && !! this.mel && ! this.mel.paused; },
	unlock() {

		if ( this.muted ) return;
		if ( this.ctx ) {

			if ( this.mel && ( this.ctx.state !== 'running' || ( this.mel.paused && ! this.userPaused && this.musicTarget() > 0 ) ) ) this.musicLevel();
			return;

		}

		try {

			const ctx = this.ctx = new ( window.AudioContext || window.webkitAudioContext )();
			this.master = ctx.createGain();
			this.master.gain.value = 0.9 * S.sfx;
			// one limiter on the way out: engine, tyres, crashes and music share the headroom
			this.comp = ctx.createDynamicsCompressor();
			this.comp.threshold.value = - 14; this.comp.knee.value = 12; this.comp.ratio.value = 5; this.comp.attack.value = 0.004; this.comp.release.value = 0.2;
			this.master.connect( this.comp ).connect( ctx.destination );
			this.lp = ctx.createBiquadFilter();
			this.lp.type = 'lowpass';
			this.lp.frequency.value = 4000;
			// the car's own sounds (engine, tyres, pops, turbo) share one bus: it feeds the master and the wall reflections
			this.carBus = ctx.createGain();
			// the cabin (cockpit view): the car heard through its body, the exhaust and the street duller and a little quieter
			this.cabin = ctx.createBiquadFilter(); this.cabin.type = 'lowpass'; this.cabin.frequency.value = 20000; this.cabin.Q.value = 0.4;
			this.cabinG = ctx.createGain(); this.cabinG.gain.value = 1;
			// the recorded engine's own level, for the cut and the bark of a seamless gear change (shift())
			this.engG = ctx.createGain(); this.lp.connect( this.engG ).connect( this.carBus ); this.carBus.connect( this.cabin ).connect( this.cabinG ).connect( this.master );
			this.space( ctx );
			// ambience has its own level under the effects (sea, harbour, forest, birds, wind, city; gulls as one-shots)
			this.ambG = ctx.createGain(); this.ambG.gain.value = 0;
			this.ambCab = ctx.createBiquadFilter(); this.ambCab.type = 'lowpass'; this.ambCab.frequency.value = 20000;
			this.ambG.connect( this.ambCab ).connect( this.master );
			this.o1 = ctx.createOscillator(); this.o1.type = 'sawtooth';
			this.syn = ctx.createGain(); this.syn.gain.value = 0;
			const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
			this.o1.connect( f ).connect( this.syn ).connect( this.master ); this.o1.start();
			const len = ctx.sampleRate, nb = ctx.createBuffer( 1, len, ctx.sampleRate ), d = nb.getChannelData( 0 );
			for ( let i = 0; i < len; i ++ ) d[ i ] = Math.random() * 2 - 1;
			this.noiseBuf = nb;
			// tyre roar and wind: they grow with speed and give the sense of going fast; a rumble on cobbles and gravel
			const mk = ( type, f, q ) => { const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; src.connect( fl ).connect( g ).connect( this.master ); src.start( 0, Math.random() ); return { fl, g }; };
			this.roar = mk( 'lowpass', 220, 0.6 ); this.rough = mk( 'lowpass', 120, 1.2 );
			// the recorded engine, read in phase-locked grains (public/grain-worklet.js): no audible loop
			if ( ctx.audioWorklet && typeof AudioWorkletNode === 'function' ) ctx.audioWorklet.addModule( './grain-worklet.js' ).then( () => {

				this.grain = new AudioWorkletNode( ctx, 'tr-grain', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [ 1 ] } );
				this.grain.connect( this.lp );
				if ( this.car ) { const id = this.car.id; this.car = null; this.setCar( id ); }

			} ).catch( () => {} );
			// the engine voice: a physical model in an AudioWorklet (public/engine-worklet.js, voices in src/engine-voices.js)
			if ( ctx.audioWorklet && typeof AudioWorkletNode === 'function' ) ctx.audioWorklet.addModule( './engine-worklet.js' ).then( () => {

				this.voice = new AudioWorkletNode( ctx, 'tr-engine', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [ 1 ] } );
				this.voiceG = ctx.createGain(); this.voiceG.gain.value = 0;
				this.voice.connect( this.voiceG ).connect( this.carBus );
				// the voice makes its own blow-off and afterfire and says when a bang went off
				this.voice.port.onmessage = ( { data: d } ) => { if ( d.ev ) this.voiceEvent( d.ev, d.k ); };
				this.voiceCar = null; this.voiceCfg( S.car );

			} ).catch( () => { this.voiceFail = true; this.setCar( S.car ); } );
			else this.voiceFail = true;

			this.load();
			this.musicInit();

		} catch { this.ctx = null; }

	},
	// ---- music: every track in MUSIC, shuffled or in order, looping as a playlist ----
	musicInit() {

		const el = this.mel = new Audio();
		el.preload = 'auto';
		this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0;
		this.musicLp = this.ctx.createBiquadFilter(); this.musicLp.type = 'lowpass'; this.musicLp.frequency.value = 20000;
		this.ctx.createMediaElementSource( el ).connect( this.musicLp ).connect( this.musicGain ).connect( this.comp );
		el.onended = () => { this.ended = true; achEv( 'song' ); this.nextTrack(); };
		el.onplay = el.onpause = () => updateMiniPlayer();
		el.ontimeupdate = el.ondurationchange = () => updateProgress();
		this.queue = []; this.hist = [];
		this.nextTrack();

	},
	nextTrack( fade = false ) {

		if ( ! this.mel ) return;
		if ( fade && ! this.mel.paused && this.musicTarget() > 0 ) {

			// fade the current song out, then start a new one
			const t = this.ctx.currentTime;
			this.musicGain.gain.cancelScheduledValues( t );
			this.musicGain.gain.setTargetAtTime( 0, t, 0.25 );
			clearTimeout( this.fadeT );
			this.fadeT = setTimeout( () => this.nextTrack(), 1100 );
			return;

		}

		if ( ! this.queue.length ) {

			let q = MUSIC.slice();
			if ( this.shuffle ) {

				for ( let i = q.length - 1; i > 0; i -- ) { const j = Math.floor( Math.random() * ( i + 1 ) ); [ q[ i ], q[ j ] ] = [ q[ j ], q[ i ] ]; }
				if ( q[ 0 ] === this.track ) q.push( q.shift() ); // never the same song twice in a row

			} else { const i = MUSIC.indexOf( this.track ) + 1; q = [ ...q.slice( i ), ...q.slice( 0, i ) ]; } // in order: carry on after this song, round and round
			this.queue = q;

		}

		if ( this.track ) { this.hist.push( this.track ); if ( this.hist.length > 20 ) this.hist.shift(); }
		this.track = this.queue.shift();
		this.loadTrack();

	},
	// shuffle (the default) or the playlist in order; the songs still to come are dealt again either way
	shuffle: store.get( 'shuffle', true ),
	setShuffle( on ) { this.shuffle = on; store.set( 'shuffle', on ); this.queue = []; updateMiniPlayer(); },
	// a song picked from the playlist starts at once
	playTrack( f ) {

		if ( ! this.mel || ! MUSIC.includes( f ) ) return;
		clearTimeout( this.fadeT );
		if ( f === this.track ) { this.mel.currentTime = 0; this.userPaused = false; this.musicLevel(); return; }
		if ( this.track ) { this.hist.push( this.track ); if ( this.hist.length > 20 ) this.hist.shift(); }
		this.queue = this.shuffle ? this.queue.filter( x => x !== f ) : [];
		this.track = f;
		this.loadTrack();

	},
	// Jump inside the song. The songs are served without byte ranges, so the stream itself cannot jump (the browser
	// would start it over): the first jump in a song takes the whole file into memory and plays it from there.
	seek( f ) {

		const m = this.mel;
		if ( ! m || ! isFinite( m.duration ) ) return;
		const to = f * m.duration, track = this.track;
		if ( m.src.startsWith( 'blob:' ) ) { m.currentTime = to; updateProgress(); return; }
		this.seekTo = to;
		if ( this.seekFor === track ) return; // still fetching: the newest target wins
		this.seekFor = track;
		fetch( './music/' + track ).then( r => r.ok ? r.blob() : Promise.reject( r.status ) ).then( b => {

			if ( this.track !== track ) return;
			if ( this.blobUrl ) URL.revokeObjectURL( this.blobUrl );
			this.blobUrl = URL.createObjectURL( b );
			m.addEventListener( 'loadedmetadata', () => { if ( this.track === track ) { m.currentTime = this.seekTo; updateProgress(); } }, { once: true } );
			m.src = this.blobUrl;
			this.musicLevel();

		} ).catch( () => {} ).finally( () => { if ( this.seekFor === track ) this.seekFor = null; } );

	},
	prevTrack() {

		if ( ! this.mel ) return;
		// more than 3 s into a song: restart it; otherwise go back to the previous one
		if ( this.mel.currentTime > 3 || ! this.hist.length ) { this.mel.currentTime = 0; return; }
		const go = () => { this.queue.unshift( this.track ); this.track = this.hist.pop(); if ( ! this.shuffle ) this.queue = []; this.loadTrack(); };
		if ( ! this.mel.paused && this.musicTarget() > 0 ) {

			const t = this.ctx.currentTime;
			this.musicGain.gain.cancelScheduledValues( t );
			this.musicGain.gain.setTargetAtTime( 0, t, 0.2 );
			clearTimeout( this.fadeT );
			this.fadeT = setTimeout( go, 900 );

		} else go();

	},
	loadTrack() {

		if ( this.logged && this.logged !== this.track ) track( 'song', this.logged.replace( /\.\w+$/, '' ), this.ended ? 'end' : 'skip', Math.round( this.mel.currentTime || 0 ), this.shuffle ? 1 : 0 );
		this.logged = this.track; this.ended = false;
		this.mel.src = './music/' + this.track;
		this.seekFor = null;
		if ( this.blobUrl ) { URL.revokeObjectURL( this.blobUrl ); this.blobUrl = null; }
		this.userPaused = false;
		if ( started && ! inMenu && ! paused && ! gigSong ) showNowPlaying( this.track );
		updateMiniPlayer();
		this.musicLevel();

	},
	togglePlay() {

		if ( ! this.mel ) return;
		if ( this.musicTarget() <= 0 ) { toast( t( 'Muusika on väljas' ) ); return; }
		this.userPaused = ! this.userPaused;
		this.musicLevel();

	},
	musicTarget() { return this.muted ? 0 : S.music * 0.55 * ( 1 - gigAt().k ); }, // (by the concert's stage the car's own music steps back: src/concert.js)
	// car and world (engine, tyres, crashes, horn) share one level; the music has its own
	sfxLevel() { if ( this.ctx ) this.master.gain.setTargetAtTime( 0.9 * S.sfx, this.ctx.currentTime, 0.05 ); },
	// cockpit view: the sound of the car from inside it (Martin, 11 Dec 2026)
	setCabin( on ) {

		this.inCabin = on;
		if ( ! this.ctx || ! this.cabin ) return;
		const t = this.ctx.currentTime;
		this.cabin.frequency.setTargetAtTime( on ? 2400 : 20000, t, 0.12 );
		this.cabinG.gain.setTargetAtTime( on ? 0.82 : 1, t, 0.12 );
		this.ambCab.frequency.setTargetAtTime( on ? 1400 : 20000, t, 0.12 );

	},
	// the gear lever going into its gate: a short knock of the linkage through the floor
	clunk() {

		const c = this.ctx; if ( ! c || this.muted ) return;
		const n = Math.floor( c.sampleRate * 0.07 ), b = c.createBuffer( 1, n, c.sampleRate ), d = b.getChannelData( 0 );
		for ( let i = 0; i < n; i ++ ) { const k = i / n; d[ i ] = ( Math.random() * 2 - 1 ) * Math.exp( - k * 9 ) * 0.6 + Math.sin( i / c.sampleRate * 2 * Math.PI * 150 ) * Math.exp( - k * 14 ) * 0.7; }
		const src = c.createBufferSource(); src.buffer = b;
		const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.7;
		const g = c.createGain(); g.gain.value = 0.35;
		src.connect( f ).connect( g ).connect( this.master ); src.start();

	},
	// a stroke of the wipers (src/windscreen.js): rubber over wet glass, a soft knock where it turns; first: the washer's squirt
	wipe( first ) {

		const c = this.ctx; if ( ! c || this.muted ) return;
		const n = Math.floor( c.sampleRate * 0.6 ), b = c.createBuffer( 1, n, c.sampleRate ), d = b.getChannelData( 0 );
		for ( let i = 0, y = 0; i < n; i ++ ) { const k = i / n, w = Math.random() * 2 - 1; y += ( w - y ) * ( first ? 0.6 : 0.22 ); d[ i ] = y * Math.sin( Math.PI * k ) * 0.7 + Math.sin( i / c.sampleRate * 2 * Math.PI * 95 ) * Math.exp( - k * 40 ) * 0.5; }
		const src = c.createBufferSource(); src.buffer = b;
		const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = first ? 2600 : 1100; f.Q.value = 0.6;
		const g = c.createGain(); g.gain.value = this.inCabin ? 0.22 : 0.07;
		src.connect( f ).connect( g ).connect( this.master ); src.start();

	},
	musicLevel() {

		if ( ! this.mel ) return;
		const v = this.musicTarget(), t = this.ctx.currentTime;
		this.musicGain.gain.cancelScheduledValues( t );
		this.musicGain.gain.setTargetAtTime( v, t, 0.3 );
		if ( v > 0 && ! this.userPaused ) { if ( this.ctx.state === 'suspended' ) this.ctx.resume(); this.mel.play().catch( () => {} ); } else this.mel.pause();

	},
	// cut one sound out of a decoded sprite; loops carry a tail that is crossfaded into the head (seamless after MP3)
	slice( buf, m, sr ) {

		const r = buf.sampleRate / sr, s = Math.round( m.s * r ), n = Math.round( m.n * r ), x = m.x ? Math.round( m.x * r ) : 0, L = n - x;
		const d = buf.getChannelData( 0 ), out = this.ctx.createBuffer( 1, L, buf.sampleRate ), o = out.getChannelData( 0 );
		o.set( d.subarray( s, s + L ) );
		for ( let k = 0; k < x; k ++ ) { const w = Math.sin( k / x * Math.PI / 2 ) ** 2; o[ k ] = d[ s + k ] * w + d[ s + L + k ] * ( 1 - w ); }
		return out;

	},
	async sprite( file ) { return this.ctx.decodeAudioData( await ( await fetch( './audio/' + file ) ).arrayBuffer() ); },
	async load() {

		if ( this.loading ) return;
		this.loading = true;
		// everything sits in a few MP3 sprites (public/audio, built by scripts/audio/pack.py): fx.mp3 and one per car
		try {

			this.am = await ( await fetch( './audio/audio.json' ) ).json();
			const fx = this.am.fx, buf = await this.sprite( fx.file );
			for ( const [ n, m ] of Object.entries( fx.seg ) ) this.bufs[ n ] = this.slice( buf, m, fx.sr );

		} catch { this.am = null; }

		this.setCar( S.car );
		const loop = ( n, g ) => { const src = this.ctx.createBufferSource(); src.buffer = this.bufs[ n ]; src.loop = true; src.connect( g ).connect( this.master ); src.start( 0, Math.random() * src.buffer.duration ); return src; };
		// tyres: three squeal recordings; each new slide picks another one and starts it somewhere else
		// tyres: real recordings only (9 Dec 2026, Martin: the made scrub sounded like a hiss). Three layers, each a slot that
		// plays one looped take and crossfades to another every few seconds, so a long drift never repeats: fast drift on
		// asphalt (tsq), slow drift / donut (tsl), sliding on loose ground (tdt); plus one-shots when a slide starts (tch, tdk)
		this.skid = this.ctx.createGain(); this.skid.gain.value = 0.75; this.skid.connect( this.carBus );
		this.tyre = { fast: this.slot( 'tsq' ), slow: this.slot( 'tsl' ), dirt: this.slot( 'tdt', 2400 ), was: 0, on: false, loose: false };
		// the turbo is a recording: a real compressor's whistle and air, cut out of a dyno run above the engine and pitched
		// with the turbine (voiceSet)
		if ( this.bufs.turbo ) {

			this.tb = this.ctx.createGain(); this.tb.gain.value = 0; this.tbSrc = this.ctx.createBufferSource();
			this.tbSrc.buffer = this.bufs.turbo; this.tbSrc.loop = true; this.tbSrc.playbackRate.value = 0.3;
			this.tbSrc.connect( this.tb ).connect( this.carBus ); this.tbSrc.start( 0 ); this.spin = 0; this.spinV = 0; this.tbT = 0;

		}
		if ( this.bufs.spray ) { this.spray = this.ctx.createGain(); this.spray.gain.value = 0; loop( 'spray', this.spray ); }
		cityIn.then( () => this.loadAmb() ); // (after the city: 2.4 MB the menu does not play)
		// surfaces, stones, scrapes, foliage, debris (src/world-sounds.js), in their own file
		this.ws = new WorldSounds( this, world ); cityIn.then( () => this.ws.load() );
		if ( this.bufs.gravel ) { this.gravel = this.ctx.createGain(); this.gravel.gain.value = 0; this.gravelSrc = loop( 'gravel', this.gravel ); }

	},
	// one engine per car: pitch-flattened loops at several engine speeds, on-throttle and off-throttle sets
	async setCar( id ) {

		// the recorded loops are only fetched when they are what plays (the old-recordings setting, or no AudioWorklet)
		if ( ! this.ctx || ! this.am ) return;
		// a car that plays no recording (an engine voice, the Roadster's synthesised motors): the last car's loops stop. They
		// used to play on: from the F1 car (a clip car, always recorded) to the Roadster you heard the F1 car (17 Dec 2026)
		if ( ! this.recOn() ) { this.dropCar(); return; }
		if ( this.car && this.car.id === id ) return;
		this.want = id;
		const e = this.am.engines[ id ];
		if ( ! e ) return;
		if ( ! e.bufs ) { try { const buf = await this.sprite( e.file ); e.bufs = e.loops.map( m => this.slice( buf, m, e.sr ) ); e.bangBufs = ( e.bangs || [] ).map( m => this.slice( buf, m, e.sr ) ); } catch { return; } }
		if ( this.want !== id ) return; // the player picked another car while this one loaded
		const t = this.ctx.currentTime;
		if ( this.car ) for ( const l of this.car.loops ) if ( l.src ) { l.g.gain.setTargetAtTime( 0, t, 0.05 ); l.src.stop( t + 0.4 ); }
		// with the grain player (public/grain-worklet.js) the loops are read in phase-locked grains, never in the same order;
		// without it (old browsers) each loop plays as a plain looping buffer
		const grain = !! this.grain;
		const loops = e.loops.map( ( m, i ) => {

			if ( grain ) return { ...m, i, w: 0 };
			const src = this.ctx.createBufferSource(); src.buffer = e.bufs[ i ]; src.loop = true;
			const g = this.ctx.createGain(); g.gain.value = 0;
			src.connect( g ).connect( this.lp ); src.start( t, Math.random() * src.buffer.duration );
			return { ...m, i, src, g, w: 0 };

		} );
		if ( grain ) this.grain.port.postMessage( { loops: e.loops.map( ( m, i ) => ( { f: m.f, data: e.bufs[ i ].getChannelData( 0 ).slice() } ) ) } );
		const set = k => loops.filter( l => l.kind === k || l.kind === 'idle' ).sort( ( a, b ) => a.f - b.f );
		const on = set( 'on' ), off = set( 'off' );
		this.car = { id, e, loops, on, off, offTop: off[ off.length - 1 ].f };
		this.syn.gain.value = 0;

	},
	dropCar() {

		this.want = null;
		if ( ! this.car ) return;
		const t = this.ctx.currentTime;
		for ( const l of this.car.loops ) if ( l.src ) { l.g.gain.setTargetAtTime( 0, t, 0.05 ); l.src.stop( t + 0.4 ); }
		if ( this.grain ) this.grain.port.postMessage( { mix: [] } );
		this.car = null;

	},
	mixSet( L, fT, share ) {

		if ( share <= 0 ) return;
		let i = 0;
		while ( i < L.length - 2 && fT > L[ i + 1 ].f ) i ++;
		const a = Math.max( 0, Math.min( 1, Math.log( fT / L[ i ].f ) / Math.log( L[ i + 1 ].f / L[ i ].f ) ) );
		L[ i ].w += ( 1 - a ) * share; L[ i + 1 ].w += a * share;

	},
	update( rpm, throttle, slide, speed, boost = 0, quiet = false, surf = 1, wheels = null ) {

		if ( ! this.ctx ) return;
		const t = this.ctx.currentTime, mute = this.muted || quiet ? 0 : 1;
		if ( this.roar ) {

			const k = Math.min( 1, speed / 55 ), real = this.ws && this.ws.ready; // real: the recorded surfaces play (world-sounds.js), the noise steps back
			this.roar.g.gain.setTargetAtTime( k * k * ( real ? 0.3 : 0.5 ) * mute, t, 0.15 ); this.roar.fl.frequency.setTargetAtTime( 160 + k * 420, t, 0.2 );
			
			const loose = surf === 3 || surf === 0 || surf >= 5 && surf !== 15;
			if ( this.gravel ) { this.gravel.gain.setTargetAtTime( ( loose && ! real ? 0.33 : 0 ) * Math.min( 1, speed / 10 ) * mute, t, 0.1 ); this.gravelSrc.playbackRate.setTargetAtTime( 0.8 + Math.min( 1, speed / 30 ) * 0.4, t, 0.2 ); }
			const rg = real ? 0 : surf === 4 ? 0.55 : loose && ! this.gravel ? 0.4 : 0;
			this.rough.g.gain.setTargetAtTime( rg * Math.min( 1, speed / 14 ) * mute, t, 0.08 ); this.rough.fl.frequency.setTargetAtTime( 70 + Math.min( 1, speed / 30 ) * ( surf === 4 ? 240 : 120 ), t, 0.1 );

		}

		if ( this.ws ) this.ws.update( t, speed, slide, mute, wheels );
		// the music steps back a little when the engine works, and sounds muffled behind the menus
		if ( this.musicGain && this.mel && ! this.mel.paused ) {

			this.musicGain.gain.setTargetAtTime( this.musicTarget() * ( quiet ? 1 : 1 - 0.3 * S.sfx * Math.min( 1, throttle ) ), t, 0.4 );
			this.musicLp.frequency.setTargetAtTime( ! inMenu && ( paused || mapOpen || photo ) ? 700 : 20000, t, 0.25 );

		}

		// the same loops serve every car: higher-revving engines play them a little faster
		if ( this.car ) {

			// recorded engines cover idle to mid revs; above that the pitch keeps climbing on a gentler curve
			const c = this.car, e = c.e;
			const gx = Math.log( e.fTop * 1.25 / e.fIdle ) / Math.log( vehicle.redline / IDLE );
			// the limiter hammers here too (the recordings): the revs dip and the level drops on every cut
			const rS = shownRpm(), cutK = rS < rpm - 1 ? 1 - ( rpm - rS ) / Math.max( 250, ( vehicle.redline || 7000 ) * 0.05 ) : 1;
			// a recording cut by true pitch (audio.json `perRpm`, Hz per rpm: the F1 car, scripts/audio/f108-clip.py) is pitched by
			// the real revs; the others are spread from idle to the redline on the curve above
			const fT = e.perRpm ? Math.max( e.fIdle * 0.9, rS * e.perRpm ) : e.fIdle * Math.max( 0.85, rS / IDLE ) ** gx;
			const m = Math.max( 0, Math.min( 1, throttle ) );
			// off-throttle recordings stop lower than on-throttle ones: hand over to the muffled on-set
			const hand = Math.max( 0, Math.min( 1, ( fT / c.offTop - 1.05 ) / 0.25 ) );
			for ( const l of c.loops ) l.w = 0;
			this.mixSet( c.on, fT, Math.sqrt( m ) + Math.sqrt( 1 - m ) * hand * 0.8 );
			this.mixSet( c.off, fT, Math.sqrt( 1 - m ) * ( 1 - hand ) );
			// load: an engine pulling hard sounds fuller and brighter than one revving free with the clutch in
			const ld = Math.max( 0, Math.min( 1, vehicle.load ?? m ) );
			const vol = 1.7 * ( 0.3 + m * 0.3 + ld * 0.14 ) * ( rS < rpm - 1 ? 0.45 + 0.75 * cutK : 1 ) * mute * ( 1 + 0.1 * ( this.exhaust || 0 ) ) * ( this.synthOn() ? 0 : 1 );
			if ( c.loops[ 0 ].src ) for ( const l of c.loops ) {

				l.g.gain.setTargetAtTime( l.w * vol, t, 0.035 );
				l.src.playbackRate.setTargetAtTime( Math.max( 0.4, Math.min( 2.6, fT / l.f ) ), t, 0.025 );

			} else if ( this.grain ) {

				const mix = this.mixBuf || ( this.mixBuf = [] ); mix.length = c.loops.length * 2;
				for ( const l of c.loops ) { mix[ l.i * 2 ] = l.w * vol; mix[ l.i * 2 + 1 ] = Math.max( 0.4, Math.min( 2.6, fT / l.f ) ); }
				this.grain.port.postMessage( { mix } );

			}

			// a clip car's sound is its turbine's whine up at 2.5 .. 6 kHz: the engines' low-pass would take it away
			this.lp.frequency.setTargetAtTime( e.clip ? 16000 : 3200 + m * 6000 + ld * 4000, t, 0.08 );

		} else {

			this.o1.frequency.setTargetAtTime( rpm / 30, t, 0.02 );
			this.syn.gain.setTargetAtTime( ( 0.05 + throttle * 0.07 ) * mute * ( this.recOn() ? 1 : 0 ), t, 0.05 );

		}

		if ( this.voice ) this.voiceSet( rpm, throttle, mute );
		this.evSet( rpm, throttle, speed, mute );
		if ( this.tyre ) {

			// slide 0..1: the slide angle of a drift and the slip of a spinning or locked wheel (main loop)
			// (rubV: the rubbing speed of the loudest tyre, set by the main loop for this call: a wheel spinning on the spot is heard)
			const T = this.tyre, sl = Math.min( 1, slide ), sp = Math.min( 1, Math.max( speed, this.rubV || 0 ) / 5 ); this.rubV = 0;
			const hard = surf === 1 || surf === 2 || surf === 4, grass = surf === 0 || surf === 6;
			const q = Math.max( 0, Math.min( 1, ( sl - 0.04 ) / 0.6 ) ), lv = Math.pow( q, 1.3 ) * sp * mute;
			// fast and slow squeal share the slide by speed (slow under ~30 km/h, fast over ~70)
			const fw = Math.max( 0, Math.min( 1, ( speed - 8 ) / 12 ) ), pitch = 0.9 + 0.14 * sl + 0.08 * Math.min( 1, speed / 40 );
			this.slotRun( T.fast, hard ? lv * 0.34 * ( 0.35 + 0.65 * fw ) : 0, pitch, t );
			this.slotRun( T.slow, hard ? lv * 0.3 * ( 1 - 0.75 * fw ) : 0, pitch * 0.97, t );
			this.slotRun( T.dirt, hard ? 0 : Math.min( 1, sl * 1.4 ) * sp * 0.4 * mute, 0.85 + 0.25 * Math.min( 1, speed / 25 ), t, grass ? 1600 : 4200 );
			// a slide that starts (or a wheel that locks): a short real skid on top, louder the quicker it came
			const jump = sl - T.was; T.was += ( sl - T.was ) * 0.25;
			const on = q > 0.15 && sp > 0.4;
			if ( on && ! T.on && jump > 0.05 && mute ) this.vary( hard ? 'tch' : 'tdk', ( hard ? 0.28 : 0.4 ) * Math.min( 1, 0.4 + jump * 3 ), 0.08, { lp: grass ? 2000 : 12000, bus: this.skid } );
			T.on = on ? true : q < 0.05 ? false : T.on;

		}

	},
	// a looped tyre layer: one take at a time, a new take (and a new place in it) every 2.5..5 s and on every new slide,
	// crossfaded over 0.25 s
	slot( group, lp ) {

		const g = this.ctx.createGain(); g.gain.value = 0; let n = g;
		if ( lp ) { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.5; g.connect( f ); n = f; }
		n.connect( this.skid );
		return { group, g, f: n === g ? null : n, src: null, until: 0, lv: 0 };

	},
	slotRun( S, lv, rate, t, lp ) {

		if ( S.f && lp ) S.f.frequency.setTargetAtTime( lp, t, 0.1 );
		const quiet = lv < 0.004;
		if ( ! quiet && ( ! S.src || t > S.until || S.lv < 0.004 ) ) {

			const k = this.take( S.group );
			if ( k ) {

				const old = S.src, src = this.ctx.createBufferSource(), sg = this.ctx.createGain();
				src.buffer = this.bufs[ k ]; src.loop = true; src.base = 0.93 + Math.random() * 0.14; src.playbackRate.value = src.base * rate;
				sg.gain.setValueAtTime( 0, t ); sg.gain.linearRampToValueAtTime( 1, t + 0.25 );
				src.connect( sg ).connect( S.g ); src.start( t, Math.random() * src.buffer.duration ); src.sg = sg;
				if ( old ) { old.sg.gain.setTargetAtTime( 0, t, 0.08 ); old.stop( t + 0.6 ); }
				S.src = src; S.until = t + 2.5 + Math.random() * 2.5;

			}

		}
		if ( quiet && S.src && S.lv < 0.004 && t > S.until ) { S.src.stop( t + 0.3 ); S.src = null; }
		S.lv = lv;
		S.g.gain.setTargetAtTime( lv, t, lv > S.g.gain.value ? 0.05 : 0.12 );
		if ( S.src ) S.src.playbackRate.setTargetAtTime( S.src.base * rate, t, 0.1 );

	},
	// ---- variation: every effect has several takes (name0, name1, ...); never the same take twice in a row, and each
	// play a little higher or lower and louder or softer, as a real event never repeats exactly ----
	takes( g ) { const c = this.takeC || ( this.takeC = {} ); return c[ g ] || ( c[ g ] = Object.keys( this.bufs ).filter( k => k.startsWith( g ) && /^\d+$/.test( k.slice( g.length ) ) ) ); },
	take( g ) {

		const L = this.takes( g ); if ( ! L.length ) return null;
		const last = ( this.lastTake || ( this.lastTake = {} ) )[ g ];
		let k; do k = L[ Math.floor( Math.random() * L.length ) ]; while ( L.length > 1 && k === last );
		this.lastTake[ g ] = k; return k;

	},
	// play one take of a group: vol, pitch spread (+-), pan (-1..1), the bus (car sounds go through the reflections)
	vary( g, vol = 1, spread = 0.06, o = {} ) {

		if ( ! this.ctx || this.muted ) return null;
		const k = this.take( g ); if ( ! k ) return null;
		const c = this.ctx, src = c.createBufferSource(); src.buffer = this.bufs[ k ];
		src.playbackRate.value = ( o.rate || 1 ) * ( 1 + ( Math.random() * 2 - 1 ) * spread );
		const gn = c.createGain(); gn.gain.value = vol * ( 0.85 + Math.random() * 0.3 );
		let n = src.connect( gn );
		if ( o.lp ) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; n = n.connect( f ); }
		if ( o.pan && c.createStereoPanner ) { const p = c.createStereoPanner(); p.pan.value = o.pan; n = n.connect( p ); }
		n.connect( o.bus || this.carBus || this.master ); src.start( c.currentTime + ( o.delay || 0 ) );
		return src;

	},
	// ---- space: what the car's sound does around it. Walls beside the car send it back (one early reflection a side,
	// delayed by the distance there and back, duller and quieter the further away), a tunnel or a deck overhead rings
	// (a short reverb), a street between buildings a little ----
	space( ctx ) {

		const side = pan => { const d = ctx.createDelay( 0.3 ), g = ctx.createGain(), f = ctx.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 3200;
			let n = this.carBus.connect( d ).connect( f ).connect( g );
			if ( ctx.createStereoPanner ) { const p = ctx.createStereoPanner(); p.pan.value = pan; n = n.connect( p ); }
			n.connect( this.master ); return { d, g, f }; };
		this.refl = [ side( - 0.85 ), side( 0.85 ) ];
		// a reverb made on the spot: decaying noise, a little different each side
		const len = Math.floor( ctx.sampleRate * 1.8 ), ir = ctx.createBuffer( 2, len, ctx.sampleRate );
		for ( let ch = 0; ch < 2; ch ++ ) { const d = ir.getChannelData( ch ); for ( let i = 0; i < len; i ++ ) d[ i ] = ( Math.random() * 2 - 1 ) * Math.pow( 1 - i / len, 3.2 ) * ( i < 200 ? i / 200 : 1 ); }
		this.verb = ctx.createConvolver(); this.verb.buffer = ir;
		this.verbG = ctx.createGain(); this.verbG.gain.value = 0;
		this.carBus.connect( this.verbG ).connect( this.verb ).connect( this.master );
		this.spaceT = 0; this.envT = 0; this.env = { sea: 0, forest: 0, built: 0, open: 1, meadow: 0 };

	},
	// called every frame from the loop with the car's place: the reflections, the reverb and the ambience follow it
	around( dt, p, yaw, speed, quiet ) {

		if ( ! this.ctx || ! this.refl ) return;
		const t = this.ctx.currentTime;
		this.spaceT -= dt;
		if ( this.spaceT <= 0 && world.ready ) {

			this.spaceT = 0.15;
			const rx = Math.cos( yaw ), rz = - Math.sin( yaw ), o = new THREE.Vector3( p.x, p.y + 1.2, p.z ), dir = new THREE.Vector3();
			let walls = 0;
			// ( rx, rz ) points to the car's left (+x), and refl[ 0 ] is the left ear: until 22 Dec 2026 a wall on the left was heard on the right
			[ 1, - 1 ].forEach( ( sd, i ) => {

				dir.set( rx * sd, 0, rz * sd );
				const h = world.raycast( o, dir, 28 ), R = this.refl[ i ];
				if ( h ) {

					const d = Math.max( 1.5, h.distance ); walls ++;
					R.d.delayTime.setTargetAtTime( 2 * d / 343, t, 0.08 );
					R.g.gain.setTargetAtTime( quiet ? 0 : 0.42 * Math.pow( 1 - d / 28, 1.5 ), t, 0.1 );
					R.f.frequency.setTargetAtTime( 4500 - d * 90, t, 0.1 );

				} else R.g.gain.setTargetAtTime( 0, t, 0.2 );

			} );
			const ceil = roads.ceiling( p.x, p.z, p.y ) < p.y + 12;
			this.verbG.gain.setTargetAtTime( quiet ? 0 : ceil ? 0.55 : walls === 2 ? 0.1 : 0.02, t, 0.25 );
			this.env.built += ( walls / 2 - this.env.built ) * 0.15;
			this.inTunnel = ceil;

		}
		this.ambience( dt, p, speed, quiet );
		if ( this.spray ) this.spray.gain.setTargetAtTime( sink.on && ! quiet ? 0.55 * Math.max( 0, 1 - sink.t / 2.5 ) : 0, t, 0.1 );

	},
	// ---- ambience: sampled from where the car is twice a second: water around (sea, harbour), trees around (forest,
	// birds, wind in the leaves), buildings around (the city's distant hum). Gulls are single calls from random sides ----
	ambience( dt, p, speed, quiet ) {

		const A = this.amb; if ( ! A ) return;
		const t = this.ctx.currentTime, E = this.env;
		this.envT -= dt;
		if ( this.envT <= 0 ) {

			this.envT = 0.5;
			let w = 0, n = 0;
			for ( const r of [ 50, 140 ] ) for ( let k = 0; k < 12; k ++ ) { const a = k / 12 * 6.2832; n ++; if ( roads.waterLevel( p.x + Math.cos( a ) * r, p.z + Math.sin( a ) * r ) !== null ) w ++; }
			let tr = 0; for ( const o of world.treesNear( p.x, p.z, 45 ) ) if ( o.c !== undefined ) tr ++;
			// open grass around: the insects of a summer meadow
			let gr = 0; for ( let k = 0; k < 8; k ++ ) { const s = world.surface( p.x + Math.cos( k * 0.785 ) * 28, p.z + Math.sin( k * 0.785 ) * 28 ); if ( s === 0 || s === 6 ) gr ++; }
			E.meadow += ( Math.max( 0, gr / 8 - 0.35 ) / 0.65 * ( 1 - E.built ) * ( 1 - w / n ) - E.meadow ) * 0.4;
			E.sea += ( w / n - E.sea ) * 0.4; E.forest += ( Math.min( 1, tr / 35 ) - E.forest ) * 0.4;

		}
		if ( this.ws && this.ws.meadow && ! A.amb_meadow ) A.amb_meadow = this.ws.meadow;
		const on = quiet || this.inTunnel ? 0 : 1, sea = Math.min( 1, E.sea * 2.2 ), fo = E.forest, city = Math.max( 0, 1 - sea - fo ) * ( 0.4 + 0.6 * E.built );
		const lv = { amb_sea: sea * 0.55, amb_harbour: sea * E.built * 0.6, amb_forest: fo * 0.6, amb_birds: ( 0.12 + 0.5 * fo ) * ( 1 - sea * 0.5 ), amb_wind: 0.12 + 0.35 * fo + 0.15 * sea, amb_city: city * 0.4, amb_meadow: E.meadow * 0.4 };
		for ( const k in A ) A[ k ].g.gain.setTargetAtTime( ( lv[ k ] || 0 ) * on, t, 1.2 );
		this.ambG.gain.setTargetAtTime( 0.38 * ( 1 - Math.min( 0.5, speed / 80 ) ), t, 0.5 );
		// gulls by the water, from a random side and distance, never on a beat
		this.gullT = ( this.gullT ?? 3 ) - dt;
		if ( this.gullT <= 0 ) {

			this.gullT = 2.5 + Math.random() * 7;
			if ( on && sea > 0.15 && Math.random() < 0.3 + sea * 0.6 ) {

				const far = Math.random();
				this.vary( 'gull', ( 0.35 + 0.5 * sea ) * ( 1 - 0.7 * far ), 0.1, { pan: Math.random() * 1.6 - 0.8, lp: 9000 - 6500 * far, bus: this.ambG } );
				if ( Math.random() < 0.35 ) this.vary( 'gull', 0.25 * sea * ( 1 - far ), 0.1, { pan: Math.random() * 1.6 - 0.8, lp: 7000, bus: this.ambG, delay: 0.25 + Math.random() * 0.6 } );

			}

		}

	},
	async loadAmb() {

		if ( this.amb || this.ambLoading || ! this.am || ! this.am.amb ) return;
		this.ambLoading = true;
		try {

			const a = this.am.amb, buf = await this.sprite( a.file ), out = {};
			for ( const [ n, m ] of Object.entries( a.seg ) ) {

				const b = this.slice( buf, m, a.sr ), src = this.ctx.createBufferSource(), g = this.ctx.createGain();
				src.buffer = b; src.loop = true; g.gain.value = 0;
				src.connect( g ).connect( this.ambG ); src.start( 0, Math.random() * b.duration );
				out[ n ] = { src, g };

			}
			this.amb = out;

		} catch { this.ambLoading = false; }

	},
	// the engine model (default) or the recorded loops (S.engsnd = 'rec', and where there is no AudioWorklet)
	// a car with its own recorded sound (audio.json engines.<id>.clip: the Batmobile's turbine and backfire, Martin's clip of
	// 13 Dec 2026, scripts/audio/batmobile-clip.py) always plays its recording, whatever the setting says
	clipOn() { return !! ( this.am && this.am.engines[ S.car ] && this.am.engines[ S.car ].clip ); },
	// an electric car (audio.json engines.<id>.ev, the Tesla Roadster): no engine voice and no recording, the motors' whine
	// is made here (evSet), whatever the setting says
	evOn() { return !! ( this.am && this.am.engines[ S.car ] && this.am.engines[ S.car ].ev ); },
	synthOn() { return !! this.voice && S.engsnd !== 'rec' && ! this.clipOn() && ! this.evOn(); },
	recOn() { return ( S.engsnd === 'rec' || !! this.voiceFail || this.clipOn() ) && ! this.evOn(); },
	// The electric motors (Martin, 16 Dec 2026: "an electric car's hum"). Three tones that follow the motor speed: the
	// motor's own electrical note (4 pole pairs), its second harmonic, and the reduction gear's mesh whine higher up; at
	// low speed the inverter's switching tone sings over them (the rising "tram" note of an electric car pulling away),
	// and a soft hum of current under load. Louder pulling hard, a thinner whine on regeneration (the overrun).
	evSet( rpm, throttle, speed, mute ) {

		const on = this.evOn();
		if ( ! on && ! this.ev ) return;
		const c = this.ctx, t = c.currentTime;
		if ( ! this.ev ) {

			const bus = c.createGain(); bus.gain.value = 0; bus.connect( this.carBus || this.master );
			const osc = ( type, g0 ) => { const o = c.createOscillator(); o.type = type; const g = c.createGain(); g.gain.value = g0; o.connect( g ).connect( bus ); o.start(); return { o, g }; };
			const pwmF = c.createBiquadFilter(); pwmF.type = 'bandpass'; pwmF.frequency.value = 2200; pwmF.Q.value = 2.2;
			const pwm = c.createOscillator(); pwm.type = 'sawtooth'; const pwmG = c.createGain(); pwmG.gain.value = 0; pwm.connect( pwmF ).connect( pwmG ).connect( bus ); pwm.start();
			const hs = c.createBufferSource(); hs.buffer = this.noiseBuf; hs.loop = true; const hf = c.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 340; hf.Q.value = 1.4;
			const hg = c.createGain(); hg.gain.value = 0; hs.connect( hf ).connect( hg ).connect( bus ); hs.start();
			this.ev = { bus, m: osc( 'sine', 0 ), h2: osc( 'triangle', 0 ), gear: osc( 'sine', 0 ), pwm, pwmG, hg, hf };

		}
		const E = this.ev;
		E.bus.gain.setTargetAtTime( on ? 1.6 * mute : 0, t, 0.05 );
		if ( ! on ) return;
		const r = Math.max( 0, rpm ), f = r / 60 * 4, thr = Math.max( 0, Math.min( 1, throttle ) ), ld = Math.max( 0, Math.min( 1, vehicle.load ?? thr ) );
		const mov = Math.min( 1, r / 1200 ), iv = engineOf( S.car ).turbo || 0, regen = thr < 0.1 && speed > 3 ? 1 : 0;
		const lv = mov * ( 0.12 + 0.55 * ld + 0.12 * regen );
		E.m.o.frequency.setTargetAtTime( Math.max( 20, f ), t, 0.02 ); E.m.g.gain.setTargetAtTime( 0.05 * lv, t, 0.04 );
		E.h2.o.frequency.setTargetAtTime( Math.max( 40, f * 2 ), t, 0.02 ); E.h2.g.gain.setTargetAtTime( 0.022 * ( 1 + 0.5 * iv ) * lv, t, 0.04 );
		E.gear.o.frequency.setTargetAtTime( Math.max( 60, r / 60 * ( 9 + iv ) ), t, 0.02 ); E.gear.g.gain.setTargetAtTime( 0.03 * ( 1 + 0.25 * iv ) * mov * ( 0.3 + 0.5 * ld + 0.4 * regen ), t, 0.05 );
		// the inverter: steps up through a few notes below ~70 km/h, gone above
		const lowK = Math.max( 0, 1 - speed / 20 ) * mov;
		const step = 600 * ( 1 + 0.12 * iv ) * ( 1 + Math.floor( Math.min( 4, speed / 4 ) ) * 0.25 );
		E.pwm.frequency.setTargetAtTime( step + f * 0.5, t, 0.03 ); E.pwmG.gain.setTargetAtTime( 0.03 * lowK * ( 0.3 + 0.7 * thr ), t, 0.05 );
		E.hg.gain.setTargetAtTime( 0.05 * ld * mov, t, 0.08 ); E.hf.frequency.setTargetAtTime( 300 + f * 0.3, t, 0.1 );

	},
	// the thrusters: a burst of cold gas at the jump's take-off (and a smaller one as it touches down), and a steady rush
	// while they fire down to land it (k 0..1)
	jetBurst( k ) {

		if ( ! this.ctx || this.muted ) return;
		this.vary( 'bov', 0.75 * k, 0.05, { rate: 0.55, lp: 6500 } );
		this.noise( 0.5 + 0.4 * k, 'bandpass', 3000, 700, 0.6, 0.45 * k );
		this.noise( 0.35, 'lowpass', 900, 120, 0.7, 0.35 * k );

	},
	jetDown( k ) {

		if ( ! this.ctx ) return;
		if ( ! this.jdG ) {

			if ( k <= 0 ) return;
			const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
			const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.5;
			this.jdG = c.createGain(); this.jdG.gain.value = 0; src.connect( f ).connect( this.jdG ).connect( this.carBus || this.master ); src.start();

		}
		this.jdG.gain.setTargetAtTime( this.muted ? 0 : 0.2 * k, this.ctx.currentTime, 0.04 );

	},
	// from the voice: a bang went off in the exhaust (flames, the pad, and for a big one a recorded shot on top with its
	// own tail), or the blow-off opened
	voiceEvent( kind, k ) {

		if ( ! this.synthOn() || this.muted || inMenu || paused ) return;
		const c = this.voiceC || {}, tv = [ 0.5, 1, 1.6 ][ S.turbo ] ?? 1;
		if ( kind === 'bov' ) {

			// the blow-off is real compressed air let go, picked and pitched by the car's valve: a vent's pssh, a trumpet valve
			// (shorter, higher), the compressor's flutter (the one real recording of it, then a few short puffs dying away)
			const v = 0.7 * ( 0.45 + 0.55 * k ) * ( c.bov ?? 1 ) * tv, ty = c.bovType || 'vta';
			if ( ty === 'flutter' ) {

				this.vary( 'flut', v * 1.1, 0.08, { rate: ( c.flutF || 24 ) / 24 } );
				const n = 2 + Math.round( 3 * k ); let at = 0.42 / ( ( c.flutF || 24 ) / 24 );
				for ( let i = 0; i < n; i ++ ) { this.play1( 'bov1', v * 0.5 * Math.pow( 0.72, i ), ( 0.8 - 0.05 * i ) * ( c.whF || 1 ), at ); at += 0.075 + 0.02 * i; }

			} else if ( ty === 'chirp' ) this.vary( 'bov', v, 0.06, { rate: 1.25 * ( c.whF || 1 ) } );
			else if ( ty === 'soft' ) this.vary( 'bov', v * 0.5, 0.06, { rate: 0.85, lp: 3500 } );
			else this.vary( 'bov', v, 0.07, { rate: 0.95 * ( c.whF || 1 ) } );
			return;

		}
		if ( kind !== 'pop' ) return;
		// a bang in the exhaust: flames and the pad for the ones worth it, and a recording of a real one: a shot with its
		// tail for a big one, a short dry crack for the crackle after it
		if ( k > 0.25 ) car.pop( k );
		const lv = c.bang ?? 1, lo = ( c.bangF || 150 ) / 150;
		if ( k > 0.5 ) this.vary( 'shot', 0.7 * ( 0.5 + 0.55 * k ) * lv, 0.12, { rate: 0.92 + 0.12 * lo } );
		else this.vary( 'crk', 0.7 * ( 0.16 + 0.9 * k ) * lv, 0.18, { rate: 1.05 + 0.25 * lo, lp: 5000 + 9000 * k } );

	},
	// one named take at a time and rate
	play1( name, vol, rate, delay ) {

		const b = this.bufs[ name ]; if ( ! b || ! this.ctx || this.muted ) return;
		const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = b; src.playbackRate.value = rate; g.gain.value = vol;
		src.connect( g ).connect( this.carBus || this.master ); src.start( this.ctx.currentTime + delay );

	},
	voiceCfg( id ) {

		// the engine parts change the voice (engine-voices.js tuneVoice): the same car with another turbo is another voice
		const e = engineOf( id ), key = `${ id }${ e.turbo || 0 }${ e.exhaust || 0 }${ e.ecu || 0 }`;
		if ( ! this.voice || this.voiceCar === key ) return;
		this.voiceCar = key;
		const spec = CAR_SPECS.find( s => s.id === id ) || {};
		this.voiceC = voiceFor( id, spec, e );
		this.voice.port.postMessage( { cfg: this.voiceC } );

	},
	voiceSet( rpm, throttle, mute ) {

		const t = this.ctx.currentTime, on = this.synthOn();
		this.voiceG.gain.setTargetAtTime( on ? mute * 1.9 : 0, t, 0.05 );
		if ( ! on ) { if ( this.tb ) this.tb.gain.setTargetAtTime( 0, t, 0.05 ); return; }
		this.voiceCfg( S.car );
		const sp = vehicle.spec || {}, thr = Math.max( 0, Math.min( 1, throttle ) );
		// a supercharger has no lag: its boost is the revs and the throttle, only for the ear
		const boost = sp.turbo ? vehicle.boost || 0 : this.voiceC && this.voiceC.charger ? ( 0.25 + 0.75 * thr ) * Math.min( 1, rpm / ( vehicle.redline || 7000 ) ) : 0;
		if ( this.tb ) {

			// the turbine has its own inertia: it spins up behind the boost and runs down slowly after a lift. The recording is
			// pitched with it (its own whistle sits near 6.8 kHz) and is loudest while the wheel gains speed
			const c = this.voiceC || {}, dt = Math.min( 0.1, Math.max( 0.001, t - this.tbT ) ); this.tbT = t;
			const b = c.turbo ? boost : 0, want = thr > 0.05 ? b : b * 0.6, s0 = this.spin;
			this.spin += ( want - this.spin ) * ( 1 - Math.exp( - dt / ( want > this.spin ? c.spool ?? 0.3 : 0.75 ) ) );
			this.spinV += ( Math.max( 0, ( this.spin - s0 ) / dt ) - this.spinV ) * Math.min( 1, dt * 12 );
			const sn = this.spin, lev = sn * ( 0.2 * sn + 0.3 * sn * thr + Math.min( 1.1, this.spinV * 0.75 ) );
			this.tb.gain.setTargetAtTime( 0.42 * lev * ( c.whistle ?? 1 ) * ( [ 0.5, 1, 1.6 ][ S.turbo ] ?? 1 ) * mute, t, 0.04 );
			this.tbSrc.playbackRate.setTargetAtTime( Math.max( 0.2, Math.min( 1.3, ( 0.3 + 0.5 * Math.pow( sn, 1.2 ) ) * ( c.whF || 1 ) ) ), t, 0.04 );

		}
		this.voice.port.postMessage( { set: { rpm, thr, load: Math.max( 0, Math.min( 1, vehicle.load ?? thr ) ), boost,
			cut: rpm >= ( sp.limit || 7500 ) - 80 && thr > 0.3 ? 1 : 0, shift: vehicle.shiftT > 0 && thr > 0.3 ? 1 : 0, redline: vehicle.redline || 7000, idle: sp.idle || IDLE, on: 1, vol: 1, sport: 0, fx: 0, turboVol: [ 0.5, 1, 1.6 ][ S.turbo ] ?? 1 } } );

	},
	voiceEv( kind, k ) { if ( this.synthOn() ) { this.voice.port.postMessage( { ev: kind, k } ); return true; } return false; },
	noise( dur, type, f0, f1, q, vol, delay = 0 ) {

		if ( ! this.ctx || this.muted ) return;
		const c = this.ctx, t = c.currentTime + delay;
		const src = c.createBufferSource(); src.buffer = this.noiseBuf;
		const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
		f.frequency.setValueAtTime( f0, t ); f.frequency.exponentialRampToValueAtTime( f1, t + dur );
		const g = c.createGain();
		g.gain.setValueAtTime( 0.0001, t ); g.gain.exponentialRampToValueAtTime( vol, t + 0.008 ); g.gain.exponentialRampToValueAtTime( 0.0001, t + dur );
		src.connect( f ).connect( g ).connect( this.master );
		src.start( t, Math.random() * 0.5 ); src.stop( t + dur + 0.05 );

	},
	splash() { if ( this.vary( 'splash', 0.85, 0.08 ) ) return; this.noise( 0.9, 'lowpass', 1800, 300, 0.7, 0.5 ); this.noise( 0.5, 'bandpass', 900, 250, 1.0, 0.35, 0.12 ); },
	shift( k ) {

		// The F1 car's seamless box (Martin, 14 Dec 2026: "bring the gear change forward, it is hardly heard"). On his on-board
		// clip a change is 26 ms with almost no dip, which in the game went by unheard. Here it is played up, as it sounds from
		// trackside: the ignition cut is a short hole in the engine, the power comes back with a bark a third louder, and the
		// dogs go in with a hard, high clack. Changing down: the blip, a burst half as loud again.
		const e = this.am && this.am.engines[ S.car ];
		if ( e && e.perRpm && this.clipOn() && this.engG && this.ctx ) {

			const t = this.ctx.currentTime, g = this.engG.gain, up = vehicle.gear > ( this.gearWas || 0 ), on = vehicle.throttle > 0.3;
			this.gearWas = vehicle.gear;
			g.cancelScheduledValues( t ); g.setValueAtTime( g.value, t );
			if ( up && on ) { g.linearRampToValueAtTime( 0.08, t + 0.008 ); g.setValueAtTime( 0.08, t + 0.04 ); g.linearRampToValueAtTime( 1.4, t + 0.055 ); g.linearRampToValueAtTime( 1, t + 0.2 ); }
			else { g.linearRampToValueAtTime( 1.5, t + 0.02 ); g.linearRampToValueAtTime( 1, t + 0.16 ); }
			if ( this.bufs.shift ) this.play( 'shift', ( up && on ? 0.75 : 0.5 ) * k, 1.5 + Math.random() * 0.15 );
			return;

		}
		this.gearWas = vehicle.gear;
		if ( this.engG ) this.engG.gain.value = 1;
		if ( this.bufs.shift ) return this.play( 'shift', 0.35 * k, 0.9 + Math.random() * 0.2 ); this.clack( k );

	},
	clack( k ) { this.noise( 0.07, 'bandpass', 900, 400, 1.6, 0.22 * k ); },
	// nitro: a real air release as it opens (the bov takes are compressed air let go), then a steady hiss of gas while it
	// flows (filtered noise, rising), cut short when it closes
	nitro( on ) {

		if ( ! this.ctx || this.muted ) return;
		const c = this.ctx, t0 = c.currentTime;
		if ( on ) {

			this.vary( 'bov', 0.42, 0.05, { rate: 0.72, lp: 7000 } );
			if ( ! this.nosG ) {

				const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
				const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 2600; hp.Q.value = 0.6;
				this.nosF = hp;
				this.nosG = c.createGain(); this.nosG.gain.value = 0;
				src.connect( hp ).connect( this.nosG ).connect( this.carBus || this.master ); src.start();

			}

			this.nosG.gain.cancelScheduledValues( t0 ); this.nosG.gain.setTargetAtTime( 0.07, t0, 0.06 );
			this.nosF.frequency.cancelScheduledValues( t0 ); this.nosF.frequency.setValueAtTime( 1800, t0 ); this.nosF.frequency.linearRampToValueAtTime( 3400, t0 + 2.5 );

		} else if ( this.nosG ) { this.nosG.gain.cancelScheduledValues( t0 ); this.nosG.gain.setTargetAtTime( 0, t0, 0.05 ); }

	},
	bov( k ) { if ( this.vary( 'bov', 0.5 + 0.5 * k, 0.07 ) ) return; this.noise( 0.35 + k * 0.25, 'bandpass', 4200, 1400, 1.2, 0.22 * k ); this.noise( 0.12, 'highpass', 6000, 3000, 0.7, 0.08 * k ); },
	pop( k ) {

		if ( ! this.ctx || this.muted ) return;
		// a clip car: its own backfire out of the tail's nozzle (the takes of its recording), at most one bang every 0.32 s
		// (the physics pops 14 times a second on a lift), never the same take twice in a row
		const bb = this.clipOn() && this.car && this.car.id === S.car && this.car.e.bangBufs;
		if ( bb && bb.length ) {

			const now = this.ctx.currentTime;
			if ( now - ( this.bangAt || 0 ) < 0.32 ) return true;
			this.bangAt = now;
			let i = Math.floor( Math.random() * bb.length ); if ( i === this.bangLast ) i = ( i + 1 ) % bb.length; this.bangLast = i;
			const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
			src.buffer = bb[ i ]; src.playbackRate.value = 0.94 + Math.random() * 0.12; g.gain.value = 0.9 * ( 0.55 + 0.45 * k );
			src.connect( g ).connect( this.carBus || this.master ); src.start( now );
			return 'bang';

		}
		// a rally car with anti-lag now and then bangs; everything else pops and crackles
		const v = voiceFor( S.car, vehicle.spec || {} );
		if ( v.als && Math.random() < 0.25 * v.als && this.vary( 'bang', 0.5 + 0.4 * k, 0.1 ) ) return;
		if ( this.vary( 'pop', 0.45 + k * 0.55, 0.12 ) ) return;
		const c = this.ctx, t = c.currentTime;
		const o = c.createOscillator(); o.type = 'triangle';
		o.frequency.setValueAtTime( 110 + Math.random() * 40, t ); o.frequency.exponentialRampToValueAtTime( 45, t + 0.09 );
		const g = c.createGain(); g.gain.setValueAtTime( 0.5 * k, t ); g.gain.exponentialRampToValueAtTime( 0.0001, t + 0.1 );
		o.connect( g ).connect( this.master ); o.start( t ); o.stop( t + 0.12 );
		this.noise( 0.06 + Math.random() * 0.04, 'lowpass', 2500, 400, 0.8, 0.45 * k );
		if ( Math.random() < 0.5 ) this.noise( 0.03, 'highpass', 3000, 2000, 0.5, 0.25 * k, 0.03 + Math.random() * 0.05 );

	},
	play( name, vol = 1, rate = 1 ) {

		if ( ! this.ctx || this.muted || ! this.bufs[ name ] ) return;
		const src = this.ctx.createBufferSource(); src.buffer = this.bufs[ name ]; src.playbackRate.value = rate;
		const g = this.ctx.createGain(); g.gain.value = vol;
		src.connect( g ).connect( this.master ); src.start();

	},
	// a hit: the body of the crash by its strength, and on top what was hit (metal pole, glass, wood, plastic)
	bang( s, kind = 'wall' ) {

		if ( ! this.ctx || this.muted ) return;
		const mat = { metal: 'metal', rail: 'metal', car: 'metal', glass: 'glass', wood: 'wood', tree: 'wood', plastic: 'plastic' }[ kind ];
		if ( this.ws ) this.ws.hit( s, kind );
		// a tyre stack: a dull heavy knock, no metal and no glass
		if ( kind === 'tyres' && this.vary( 'bump', 0.7, 0.12, { rate: 0.7, lp: 900 } ) ) { this.vary( 'bump', 0.4, 0.15, { rate: 0.8, lp: 1200, delay: 0.09 + Math.random() * 0.08 } ); return; }
		if ( kind === 'hedge' && this.vary( 'bsh', 0.75, 0.15 ) ) { this.vary( 'bump', 0.22, 0.1, { rate: 0.8, lp: 900 } ); return; } // leaves and twigs, hardly a knock
		// a tree: the trunk (world-sounds.js 'trk') and the bodywork's dull half; the bright wood takes click like a rope on a mast
		if ( kind === 'tree' && this.ws && this.ws.ready ) { this.vary( s < 0.45 ? 'bump' : 'crash', Math.min( 1, 0.25 + s * 0.6 ), 0.08, { rate: 0.85, lp: 1600 + 1600 * s } ); return; }
		const body = s < 0.45 || kind === 'ground' && s < 0.7 ? 'bump' : 'crash';
		const a = kind === 'plastic' && s < 0.5 ? null : this.vary( body, Math.min( 1, 0.3 + s * 0.8 ), 0.08 );
		const b = mat ? this.vary( mat, Math.min( 1, 0.35 + s * 0.7 ) * ( kind === 'tree' ? 0.7 : 1 ), 0.08, { delay: 0.01 } ) : null;
		if ( a || b ) return;
		const have = [ 0, 1 ].map( i => ( s < 0.45 ? 'bump' : 'crash' ) + i ).filter( n => this.bufs[ n ] );
		const real = have[ Math.floor( Math.random() * have.length ) ];
		if ( real ) return this.play( real, Math.min( 1, 0.35 + s * 0.8 ), 0.92 + Math.random() * 0.16 );
		const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf;
		const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
		const g = this.ctx.createGain(); const t = this.ctx.currentTime;
		g.gain.setValueAtTime( 0.6 * s, t ); g.gain.exponentialRampToValueAtTime( 0.001, t + 0.35 );
		n.connect( lp ).connect( g ).connect( this.master ); n.start( t ); n.stop( t + 0.4 );

	},
	horn() {

		this.unlock();
		if ( ! this.ctx || this.muted ) return;
		const t = this.ctx.currentTime;
		for ( const f of [ 415, 523 ] ) {

			const o = this.ctx.createOscillator(), g = this.ctx.createGain();
			o.type = 'square'; o.frequency.value = f;
			g.gain.setValueAtTime( 0.07, t ); g.gain.exponentialRampToValueAtTime( 0.001, t + 0.5 );
			o.connect( g ).connect( this.master ); o.start( t ); o.stop( t + 0.55 );

		}

	},
};

// ---------- spawning ----------
function spawnAt( v, exact = false, quick = false ) {

	if ( liveRef ) liveRef.teleported();
	spawning = { at: v.clone(), t: 0, p: 0, exact, quick, bg: inMenu && ! city.ready }; // exact: the car goes exactly there (the ski jump's start deck), no search for open asphalt
	// a trip never starts under the pause menu: a paused frame returns before trySpawn, so the trip screen stood at 0 %
	// until the player found the pause key (the results screen holds the game on purpose and starts no trips)
	if ( paused && ! ( hub && hub.open ) ) { paused = false; $( 'pause' ).style.display = 'none'; document.body.classList.remove( 'p-open' ); last = performance.now(); }
	if ( shopCard.open ) { shopCard.hide(); shopAt = null; paused = false; }
	skids.lift();
	rumbleStop(); // the pad must not keep shaking through the trip screen
	teleT = performance.now();
	if ( quick || spawning.bg ) { /* back on the road where the car stands: everything is loaded, no screen; or behind the first menu */ } else travelShow();

}

// the TV tower's stair run: its ramp stands while the run is on (src/teletorn.js); on the terrace after it, once, how to get down
let liftTold = false;
const climbAt = new THREE.Vector3();
function climbTick( y ) {

	const r = game.run, on = !! ( r && r.T && r.T.tower );
	if ( y !== undefined ) climbAt.set( spawning.at.x, y, spawning.at.z ); else climbAt.copy( vehicle.pos );
	teletorn.setClimb( on, climbAt );
	if ( ! r && y === undefined && onTerrace( climbAt ) ) { if ( ! liftTold ) { liftTold = true; toast( t( 'Lift alla: vajuta taaskäivitust (R)' ) ); } } else liftTold = false;

}

function trySpawn( dt ) {

	if ( ! offroad && ! offFail && Math.hypot( spawning.at.x - OFF_AT[ 0 ], spawning.at.z - OFF_AT[ 1 ] ) < 2000 ) return; // (near the trail its rules come first: the streets are built by them)
	spawning.t += dt;
	const ready = world.update( spawning.at.x, spawning.at.z );
	roads.update( spawning.at.x, spawning.at.z );
	facades.update( spawning.at.x, spawning.at.z );
	airport.update( 0, spawning.at.x, spawning.at.z );
	structures.update( spawning.at.x, spawning.at.z );
	fuel.update( spawning.at.x, spawning.at.z ); charge.update( spawning.at.x, spawning.at.z ); wash.update( spawning.at.x, spawning.at.z );
	malls.update( spawning.at.x, spawning.at.z );
	signs.update( spawning.at.x, spawning.at.z ); cityGates.update( 1, spawning.at.x, spawning.at.z ); signals.update( 1, spawning.at.x, spawning.at.z );
	harbour.update( spawning.at.x, spawning.at.z );
	vanasadam.update( 0, spawning.at.x, spawning.at.z );
	bussipark.update( 0, spawning.at.x, spawning.at.z ); trollipark.update( 0, spawning.at.x, spawning.at.z );
	kristiine.update( 0, spawning.at.x, spawning.at.z );
	for ( const p of icePads ) p.update( 0, spawning.at.x, spawning.at.z );
	kopli.update( 0, spawning.at.x, spawning.at.z ); cargoShips.update( spawning.at.x, spawning.at.z ); marinas.update( spawning.at.x, spawning.at.z ); fleet.update( spawning.at.x, spawning.at.z );
	ulemisteLot.update( spawning.at.x, spawning.at.z );
	cityCars.update( spawning.at.x, spawning.at.z );
	tabasalu.update( 0, spawning.at.x, spawning.at.z ); for ( const k of KARTS ) k.update( 0, spawning.at.x, spawning.at.z );
	vabaduse.update( 0, spawning.at.x, spawning.at.z );
	skijump.update( 0, spawning.at.x, spawning.at.z );
	maarjamae.update( 0, spawning.at.x, spawning.at.z ); harjumagi.update( 0, spawning.at.x, spawning.at.z ); nommeHill.update( spawning.at.x, spawning.at.z ); nommeTurg.update( 0, spawning.at.x, spawning.at.z ); if ( vanaka ) vanaka.update( 0, spawning.at.x, spawning.at.z );
	football.update( 0, spawning.at.x, spawning.at.z );
	viruGate.update( 0, spawning.at.x, spawning.at.z );
	tammRamp.update( 0, spawning.at.x, spawning.at.z ); teletorn.update( 0, spawning.at.x, spawning.at.z ); climbTick( spawning.yRef ); pakri.update( 0, spawning.at.x, spawning.at.z ); laane.update( 0, spawning.at.x, spawning.at.z ); landmarks.update( 0, spawning.at.x, spawning.at.z );
	garageRamps.update( 0, spawning.at.x, spawning.at.z );
	stuntpark.update( 0, spawning.at.x, spawning.at.z ); quarryWorks.update( 0, spawning.at.x, spawning.at.z ); concert.update( 0, spawning.at.x, spawning.at.z, { away: true } ); kiik.update( 0, spawning.at.x, spawning.at.z, { away: true } );
	raceway.update( 0, spawning.at.x, spawning.at.z );
	ads.update( 1, spawning.at.x, spawning.at.z );
	const raster = roads.rasterAt( spawning.at.x, spawning.at.z ), places = ! icePads.some( p => p.pending( spawning.at.x, spawning.at.z ) ) && ! ( vanaka && vanaka.pending( spawning.at.x, spawning.at.z ) ) && ! nommeHill.pending( spawning.at.x, spawning.at.z ) && ! nommeTurg.pending( spawning.at.x, spawning.at.z ) && ! laane.pending( spawning.at.x, spawning.at.z ) && ! landmarks.pending( spawning.at.x, spawning.at.z ) && ! football.pending( spawning.at.x, spawning.at.z ) && ! airport.pending( spawning.at.x, spawning.at.z ) && ! bussipark.pending( spawning.at.x, spawning.at.z ) && ! trollipark.pending( spawning.at.x, spawning.at.z ) && ! kopli.pending( spawning.at.x, spawning.at.z ) && ! tabasalu.pending( spawning.at.x, spawning.at.z ) && ! oismaeKart.pending( spawning.at.x, spawning.at.z ) && ! jaanimae.pending( spawning.at.x, spawning.at.z ) && ! vasalemma.pending( spawning.at.x, spawning.at.z ) && ! vabaduse.pending( spawning.at.x, spawning.at.z ) && ! skijump.pending( spawning.at.x, spawning.at.z ) && ! stuntpark.pending( spawning.at.x, spawning.at.z ) && ! maarjamae.pending( spawning.at.x, spawning.at.z ) && ! viruGate.pending( spawning.at.x, spawning.at.z ) && ! tammRamp.pending( spawning.at.x, spawning.at.z ) && ! teletorn.pending( spawning.at.x, spawning.at.z ) && ! pakri.pending( spawning.at.x, spawning.at.z ) && ! garageRamps.pending( spawning.at.x, spawning.at.z );
	if ( ! spawning.bg ) travelProgress( ready, raster, places );
	if ( ( ready < 1 || ! raster || ! places ) && spawning.t < 20 ) return;
	if ( spawning.whole && spawning.t < 8 && ( cityBusy() || ! roads.parked.mesh ) ) return; // a drive started out of the menu before the city stood
	// The first drive: nothing of the city has been drawn yet (menuWork). Its shaders are compiled off the frame here, behind the
	// loading screen (four seconds at most), and the car's physics and own model must be in.
	if ( city.first && ! spawning.bg ) {

		if ( spawning.t < 20 && ( ! vehicle.sim || ! car.real ) ) return;
		if ( city.first === 1 ) { city.first = 2; Promise.all( [ Promise.race( [ warmUp( scene ), new Promise( r => setTimeout( r, 4000 ) ) ] ), Promise.race( [ warmCars(), new Promise( r => setTimeout( r, CAR_WARM_MS ) ) ] ) ] ).catch( () => {} ).then( () => { city.first = 3; } ); }
		if ( city.first === 2 ) return;

	}

	// prefer a spot on asphalt, clear of buildings and trees
	const a = spawning.at;
	let pick = null, fallback = null, narrow = null, covered = null;
	const wide = ( x, z ) => [ [ 4, 0 ], [ - 4, 0 ], [ 0, 4 ], [ 0, - 4 ] ].filter( ( [ dx, dz ] ) => world.surface( x + dx, z + dz ) === 1 ).length >= 3;
	if ( spawning.exact ) pick = new THREE.Vector3( a.x, world.ground( a.x, a.z, spawning.yRef !== undefined ? spawning.yRef : world.height( a.x, a.z ) + 3 ), a.z );
	for ( let r = 0; r <= 120 && ! pick; r += 3 ) {

		const n = Math.max( 1, Math.round( r * 1.5 ) );
		for ( let i = 0; i < n; i ++ ) {

			const ang = i / n * Math.PI * 2;
			const x = a.x + Math.cos( ang ) * r, z = a.z + Math.sin( ang ) * r;
			const p = new THREE.Vector3( x, world.height( x, z ) + 1, z );
			if ( world.normal( x, z ).y < 0.97 || roads.waterLevel( x, z ) !== null ) continue;
			if ( world.closest( p, 4 ) || world.treesNear( x, z, 3 ).length ) continue;
			// a roof over the spot: inside a house (its walls can be further off than the 4 m above)
			const hy = p.y + 60, roof = ! spawning.quick && world.raycast( _v.set( x, hy, z ), DOWN, 58 );
			if ( roof ) { if ( ! covered ) covered = p; continue; }
			if ( ! fallback ) fallback = p;
			if ( world.surface( x, z ) !== 1 ) continue;
			if ( ! narrow ) narrow = p;
			if ( ! wide( x, z ) ) continue;
			pick = p;
			break;

		}

	}

	pick = pick || narrow || fallback || covered || new THREE.Vector3( a.x, world.height( a.x, a.z ) + 1, a.z );

	let yaw = keepYaw;
	if ( yaw === null ) {

		// face the longest open direction (usually down the street)
		let best = - 1;
		for ( let i = 0; i < 24; i ++ ) {

			const ang = i / 24 * Math.PI * 2;
			const dir = new THREE.Vector3( Math.sin( ang ), 0, Math.cos( ang ) );
			const h = world.raycast( pick, dir, 150 );
			let d = h ? h.distance : 150;
			// bonus for staying on asphalt
			for ( let s = 4; s <= 24; s += 4 ) if ( world.surface( pick.x + dir.x * s, pick.z + dir.z * s ) === 1 ) d += 6;
			if ( d > best ) { best = d; yaw = ang; }

		}

	}

	keepYaw = null;
	vehicle.place( pick.x, pick.z, yaw, spawning.yRef );
	const bg = spawning.bg;
	spawning = null;
	camPos.set( pick.x - Math.sin( yaw ) * 12, pick.y + 6, pick.z - Math.cos( yaw ) * 12 );
	camLook.copy( pick );
	camYaw = yaw;
	hideStatus();
	// what the player holds down already counts: the keyboard was the loading screen's until now
	// (the first drive: a few frames from the real camera first, `firstShown`)
	if ( ! bg ) { if ( city.first ) { city.first = 0; city.show = 8; setTimeout( firstShown, 6000 ); } else tripShown(); }
	hist.length = 0;
	vehicle.impact = 0; lastBang = false;
	// the seconds after a trip are loading, not the graphics card: neither the tier governor nor the resolution scaler
	// may judge them (a few slow windows there took a real graphics card down tier by tier)
	governor.settle( 6 ); adaptT = - 4; adaptDt.length = 0;
	chunkT = 0;
	cityArrived();

}

function tripShown() { loadScreen.hide(); for ( const c of loadScreen.held ) keys.add( c ); }

// The first drive's first frames upload what the camera sees to the graphics card (one frame of 1.5 .. 3 s in the analytics), so
// they are drawn behind the loading screen, with the game's clock all but standing (frame: dt). Then the screen goes.
function firstShown() {

	if ( ! city.show ) return;
	city.show = 0;
	last = performance.now(); teleT = last;
	tripShown();
	if ( ! bench.on ) track( 'first', S.car, city.whole ? 'whole' : 'part', Math.round( last - city.press ), Math.round( last / 100 ) / 10 );

}

// ---------- the trip screen ----------
// A trip after boot (a race start, the map) used to show the half-built city spinning under the camera while it loaded,
// which stuttered and looked broken. Now a still screen with a progress bar covers it; the city renders behind it only
// now and then (so its shaders still compile before the drive), and the rest of each frame goes to building it.
// The screen itself (picture, hints, progress) is src/loadscreen.js, the same one as the first load's.
let travelFrame = 0;
var travelPic = ''; // the picture the next trip asks for (Polt's shift start)
const loadScreen = window.loadScreen;
// a hint's {nitro} as the player has it: the pad's button once a pad is in use, otherwise the key
loadScreen.release = c => keys.delete( c ); // a key let go on the screen, heard after it left
loadScreen.names = id => padSeen && CTL.padOf( id ) !== - 1 ? CTL.padNameOf( id, CTL.padKind( padLast ) ) : t( CTL.keyName( CTL.keyOf( id ).find( Boolean ) || '' ) );
function travelShow() {

	const r = game.run, d = r && ( r.T || r.S || r.Z ), a = spawning.at;
	const kind = r && r.T ? ( r.T.gym ? 'Vigursõit' : 'Ringrada' ) : r && r.S ? 'Sprint' : r && r.Z ? 'Drift' : '', id = String( d && d.id || '' ).replace( /\.r$/, '' );
	const name = d && d.name || r && r.name || career.districtOf( a.x, a.z );
	loadScreen.show( { x: a.x, z: a.z, id: travelPic || id, title: t( name ), kind: [ kind && t( kind ), specOf( S.car ).name ].filter( Boolean ).join( ' | ' ), msg: t( 'Maa-ameti 3D-majad ja ortofoto' ) } );
	travelPic = '';

}

function travelProgress( ready, raster, places ) {

	if ( ! loadScreen.open ) return;
	// the ground and houses round the spot are most of the work, then the streets, then a place like the kart track;
	// a slow creep with time keeps the bar alive while one big piece builds, and it never goes back
	const real = 0.62 * ready + ( raster ? 0.18 : 0 ) + ( places ? 0.15 : 0 );
	const creep = 0.9 * ( 1 - Math.exp( - spawning.t / 8 ) );
	spawning.p = Math.min( 0.97, Math.max( spawning.p + 0.0015, real, creep * 0.6 ) ); // a touch forward every frame too
	loadScreen.progress( spawning.p, ready < 1 ? t( 'Maa-ameti 3D-majad ja ortofoto' ) : ! raster ? t( 'Tänavad' ) : ! places ? t( 'Rada ja paddock' ) : t( 'Valmis' ) );

}

// the loading screen leaves when the city is ready; if the browser still blocks sound it waits for a key, click, tap or pad
// button first, so the menu music is playing the moment the menu appears
let gating = false;
// analytics: the session start, and once a day what a player plays with (settings as they stand)
function trackStart() {

	telemetry.setLang( getLang() );
	telemetry.setInput( isTouch ? 'touch' : 'keys' );
	track( 'start', S.car, presetOf( S.aid ), Math.round( performance.now() / 100 ) / 10, S.detail );
	const day = new Date().toISOString().slice( 0, 10 );
	if ( store.get( 'evday', '' ) === day ) return;
	store.set( 'evday', day );
	const snap = { car: S.car, phys: S.model, aid: presetOf( S.aid ), box: S.aid.box, cam: S.cam, susp: S.susp, rush: S.rush, tacho: S.tacho, fps: S.fps, detail: S.detail, gfx: S.gfx, gpu: GPU.replace( /^ANGLE \(|, D3D.*$|Direct3D.*$/g, '' ).slice( 0, 60 ), sfx: S.sfx, music: S.music, shuffle: audio.shuffle, exhaust: S.exhaust, height: S.height, signedin: !! account.user };
	for ( const k in snap ) track( 'daily', k, snap[ k ] );

}
addEventListener( 'gamepadconnected', () => telemetry.setInput( 'pad' ) );

// ---------- the first menu (20 Dec 2026, rebuilt 23 Dec 2026) ----------
// Martin, 23 Dec 2026: the first boot and getting to drive take very long, the menu hangs while the 3D world loads behind it. Of his
// two choices he took "the menu first, the city later": the menu opens as soon as the game's data is in, on the loading screen's
// picture, and until the first drive the city is NOT drawn behind it. Drawing it was what froze the menu (frames of 1.5 .. 3 s, shaders
// and textures on their way to the graphics card). Meanwhile menuWork builds the city round the car between the frames, never right
// after a key or a click. The first drive waits behind the loading screen for the rest: shaders, first frames (trySpawn, firstShown).
//   city.ready: the first drive has begun, the city is drawn (behind the menu too when the player comes back to it)
//   city.first: 1 no drive yet, 2 its shaders are compiling, 3 compiled, 0 done; city.show: frames still to draw behind the screen
//   city.whole: all round the car was built while the menu stood
const city = { ready: false, whole: false, first: 1, show: 0, press: 0, calm: 0, w: 0, phase: 0, touch: 0, move: 0 };
for ( const n of [ 'keydown', 'pointerdown', 'wheel' ] ) addEventListener( n, () => { city.touch = city.move = performance.now(); }, { capture: true, passive: true } );
addEventListener( 'pointermove', () => { city.move = performance.now(); }, { capture: true, passive: true } );
const cityBuilding = () => world.jobs.length > 0 || world.making.size > 0 || !! roads.job || !! ( roads.queue && roads.queue.length );
const cityBusy = () => cityBuilding() || revealPending() > 0;
function cityWall( on ) {

	const w = $( 'menuwall' );
	if ( on ) { w.style.backgroundImage = `url(./loading/${loadScreen.pic}${ Math.max( innerWidth, innerHeight ) * devicePixelRatio > 1100 ? '' : '-s' }.webp)`; w.hidden = false; }
	else if ( ! w.hidden ) { w.hidden = true; w.style.backgroundImage = ''; }

}

// what the start does without comes once the ground, houses and streets round the car stand: the other cars' models, the parked
// cars, the sounds of the world
let cityCame;
const cityIn = new Promise( r => { cityCame = r; } );
let cityHere = false;
function cityArrived() {

	if ( cityHere ) return;
	cityHere = true;
	cityCame();
	loadCars();
	roads.parked.load().catch( e => console.warn( 'parked cars', e ) );

}

// one frame of the menu before the first drive: nothing of the city is drawn
// (`idleOnly`: the garage draws its turntable, the building stays between the frames)
function menuWork( dt, idleOnly = false ) {

	const now = performance.now(), B = window.__game.loadBudget, quiet = now - city.touch > 60;
	city.w += dt;
	stage( 'spawn' );
	if ( city.w > 0.2 && ( quiet || B ) ) {

		const d = city.w, p = vehicle.pos; city.w = 0;
		if ( spawning ) trySpawn( d );
		else {

			const k = city.phase = ( city.phase + 1 ) % 3;
			if ( k === 0 ) world.update( p.x, p.z ); else if ( k === 1 ) roads.update( p.x, p.z ); else facades.update( p.x, p.z );
			city.calm = cityBuilding() || ! roads.parked.mesh ? 0 : city.calm + d;
			if ( city.calm > 1 && ! city.whole ) city.whole = true;
			// the garage's first opening: its car and lights made ready while nobody touches anything
			if ( city.whole && now - city.move > 1500 ) warmShowroom();

		}

	}

	stage( 'stream' );
	const slice = B || ( idleOnly || ! quiet ? 0 : now - city.move > 800 ? 7 : starved() ? 2.5 : 0 );
	world.jobBudget = roads.budget = world.frameAllow = slice;
	roads.going = null; world.streetsDue = false;
	world.animate( dt );

}

function loaded() {

	trackStart();
	const hide = () => loadScreen.hide();
	if ( audio.muted || S.music <= 0 || audio.running() ) { hide(); return; }
	gating = true;
	loadScreen.gate( isTouch ? t( 'Puuduta ekraani' ) : 'Press any key' );
	let pad = 0;
	const go = () => {

		if ( ! gating ) return;
		gating = false;
		clearInterval( pad );
		loadScreen.press = null;
		removeEventListener( 'pointerup', go ); removeEventListener( 'keydown', go );
		audio.unlock();
		hide();

	};
	loadScreen.press = go; // a key or a tap in the loading screen's frame
	addEventListener( 'pointerup', go ); addEventListener( 'keydown', go );
	pad = setInterval( () => {

		if ( audio.running() ) return go();
		for ( const g of navigator.getGamepads ? navigator.getGamepads() : [] ) if ( g && g.buttons.some( ( b, i ) => b.pressed && i !== 14 && i !== 15 ) ) return go(); // D-pad left / right turn the hints

	}, 100 );

}

// ---------- water: the car floats for a moment, then sinks; it comes back where it last stood on a street ----------
const sink = { on: false, t: 0 }, safe = { x: 0, z: 0, yaw: 0, t: 0, ok: false };
function updateWater( dt ) {

	const p = vehicle.pos;
	const wl = roads.waterLevel( p.x, p.z );
	if ( wl !== null && p.y < wl + 0.45 ) {

		if ( ! sink.on ) { sink.on = true; sink.t = 0; audio.splash(); toast( t( 'Auto uppus!' ) ); rumble( 0.8, 0.8, 300 ); if ( ! inMenu && ! spawning ) achEv( 'sink' ); }
		sink.t += dt;
		// water drag, and a buoyancy a little weaker than gravity: a slow sink
		vehicle.vel.multiplyScalar( Math.exp( - dt * 2.2 ) );
		vehicle.vel.y += 7.5 * dt;
		vehicle.angVel.multiplyScalar( Math.exp( - dt * 2 ) );
		if ( sink.t > 2.6 ) {

			sink.on = false;
			if ( safe.ok ) { vehicle.place( safe.x, safe.z, safe.yaw ); skids.lift(); }
			else resetCar();

		}

		return;

	}

	sink.on = false;
	safe.t -= dt;
	if ( safe.t <= 0 && world.surface( p.x, p.z ) === 1 && vehicle.wheels.every( w => w.contact ) && Math.abs( vehicle.speed ) < 25 ) {

		safe.t = 1; safe.ok = true;
		// a little behind the car, so it does not drive straight back into the water
		const f = vehicle.vel.clone().setY( 0 );
		const back = f.lengthSq() > 1 ? f.normalize().multiplyScalar( - 6 ) : f.set( 0, 0, 0 );
		safe.x = p.x + back.x; safe.z = p.z + back.z; safe.yaw = vehicle.yaw;
		if ( world.surface( safe.x, safe.z ) !== 1 ) { safe.x = p.x; safe.z = p.z; }

	}

}

let keepYaw = null;
// R: three seconds back in time (the car's own trail), or back to the last gate in a run
const hist = [];
let histT = 0;
function trail( dt ) {

	histT -= dt;
	if ( histT > 0 ) return;
	histT = 0.25;
	if ( vehicle.wheels.every( w => w.contact ) && world.surface( vehicle.pos.x, vehicle.pos.z ) % 7 && Math.abs( vehicle.speed ) > 2 ) { hist.push( { p: vehicle.pos.clone(), q: vehicle.quat.clone(), sp: vehicle.speed } ); if ( hist.length > 40 ) hist.shift(); }

}

function rewind() {

	if ( spawning ) return;
	if ( game.run && game.resetToGate() ) return;
	const h = hist[ Math.max( 0, hist.length - 13 ) ];
	if ( ! h ) return resetCar();
	hist.length = Math.max( 0, hist.length - 13 );
	vehicle.pos.copy( h.p ); vehicle.quat.copy( h.q );
	vehicle.angVel.set( 0, 0, 0 );
	vehicle.vel.set( 0, 0, 1 ).applyQuaternion( h.q ).multiplyScalar( Math.max( 0, Math.min( h.sp, 14 ) ) );
	vehicle.drift = 0; vehicle.acc = 0;
	skids.lift();
	game.jumpCancel();
	toast( t( '3 sekundit tagasi' ) );

}

function resetCar() {

	if ( spawning ) return;
	keepYaw = vehicle.yaw;
	spawnAt( new THREE.Vector3( vehicle.pos.x, 0, vehicle.pos.z ), false, true );
	spawning.t = 30; // chunks are already there

}

function goPlace( i ) {

	const at = i < 0 ? lastSpot() : null;
	S.place = at ? - 1 : Math.max( 0, i ) % PLACES.length;
	keepYaw = null;
	refreshUI();
	if ( at ) { career.jumped( at.x, at.z ); keepYaw = at.yaw; spawnAt( new THREE.Vector3( at.x, 0, at.z ), true ); spawning.yRef = at.y + 1; return; }
	{ const v = placeVec( PLACES[ S.place ] ); career.jumped( v.x, v.z ); spawnAt( v ); }

}

// Where the car is, kept every 3 s while driving and when the page goes away (src/last-spot.js). The listeners capture: they run before
// cloudsave.js sends the account's save. Not the benchmark, the map robot or a headset trial: those move the car about by themselves.
const spot = { t: 0, last: store.get( 'spot', null ), off: VR_ASK || new URLSearchParams( location.search ).has( 'robot' ), up: new THREE.Vector3() };
function keepSpot() {

	spot.t = 3;
	if ( spot.off || ! started || inMenu || spawning || bench.on || game.cine ) return;
	const p = vehicle.pos;
	const v = takeSpot( { x: p.x, y: p.y, z: p.z, yaw: vehicle.yaw, up: spot.up.set( 0, 1, 0 ).applyQuaternion( vehicle.quat ).y, contacts: vehicle.wheels.filter( w => w.contact ).length, sinking: sink.on,
		race: !! game.run, street: game.run && world.surface( p.x, p.z ) === 1 ? world.ground( p.x, p.z, p.y + 1 ) : null } );
	if ( v && spotMoved( spot.last, v ) ) { spot.last = v; store.set( 'spot', v ); S.place = - 1; }

}
addEventListener( 'pagehide', keepSpot, true );
addEventListener( 'visibilitychange', () => { if ( document.visibilityState === 'hidden' ) keepSpot(); }, true );

// ---------- camera ----------
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
let camYaw = 0;
// the chase camera's feel: it falls back a little under acceleration and closes in under braking (the g the driver
// feels), dips with the body's vertical knocks, and at speed sways on smooth waves rather than per-frame noise
const bodyMotion = new BodyMotion();
const _cq = new THREE.Quaternion();
const camFeel = { g: 0, lastV: 0, vy: 0, bump: 0, t: 0, roll: 0, rush: 0 };
// free look around the car: right stick, mouse or a swipe. It eases back behind the car once you let go.
const orbit = { yaw: 0, pitch: 0, idle: 99 };
function orbitBy( dy, dp ) {

	if ( drone.following && drone.view ) { drone.orbit( dy, dp ); return; } // the drone's shot: round the car, higher and lower
	orbit.yaw = Math.atan2( Math.sin( orbit.yaw + dy ), Math.cos( orbit.yaw + dy ) );
	orbit.pitch = Math.max( - 1.2, Math.min( 1.1, orbit.pitch + dp ) );
	orbit.idle = 0;

}
const _v = new THREE.Vector3();

// ---------- cockpit (cockpit.js) ----------
// The steering wheel turns in every view (it shows through the windows); the driver and the live dials are only put up
// in the cockpit view. A gear change sends the hand nearer the middle to the lever and back, the left foot on the clutch.
const cp = { driver: null, loading: false, gauges: new Gauges(), body: null, look: 0, shiftT: 9, gear: 0, on: false, eye: new THREE.Vector3(), seatT: 0 };
// The seat (Martin, 13 Dec 2026): forward / back and up / down on the keyboard (number pad 8 / 2 and 9 / 3, 5 puts it back;
// src/controls.js group 'seat'), kept per car in the store (`seat`: { id: [ up, forward ] } in metres from the car's own eye).
const SEAT = { max: [ 0.1, 0.16 ], min: [ - 0.1, - 0.2 ], rate: 0.14 };
function seatOf( id ) { const a = S.seat[ id ]; return Array.isArray( a ) ? a : ( S.seat[ id ] = [ 0, 0 ] ); }
function seatMove( dt ) {

	const a = seatOf( car.id ), y0 = a[ 0 ], z0 = a[ 1 ];
	const dz = ( CTL.keyHeld( keys, 'seatF' ) ? 1 : 0 ) - ( CTL.keyHeld( keys, 'seatB' ) ? 1 : 0 ), dy = ( CTL.keyHeld( keys, 'seatU' ) ? 1 : 0 ) - ( CTL.keyHeld( keys, 'seatD' ) ? 1 : 0 );
	a[ 0 ] = Math.max( SEAT.min[ 0 ], Math.min( SEAT.max[ 0 ], y0 + dy * SEAT.rate * dt ) );
	a[ 1 ] = Math.max( SEAT.min[ 1 ], Math.min( SEAT.max[ 1 ], z0 + dz * SEAT.rate * dt ) );
	if ( a[ 0 ] !== y0 || a[ 1 ] !== z0 ) cp.seatT = 0.6;
	else if ( cp.seatT > 0 && ( cp.seatT -= dt ) <= 0 ) store.set( 'seat', S.seat ); // written once the keys are let go

}
function seatEye() { const a = seatOf( car.id ); cp.eye.copy( car.steer.eye ); cp.eye.y += a[ 0 ]; cp.eye.z += a[ 1 ]; return cp.eye; }
const cockpitView = () => vr && vr.on ? ! inMenu && ! spawning && !! car && !! car.steer : !! CAMS[ S.cam ].cockpit && ! vehicle.spec.moto && ! inMenu && ! game.cine && ! spawning && !! car && !! car.steer && ! ( drone.on && drone.view );
function shiftCurve( t ) { return t < 0.12 ? t / 0.12 : t < 0.22 ? 1 : t < 0.4 ? 1 - ( t - 0.22 ) / 0.18 : 0; }
function updateCockpit( dt ) {

	if ( ! car || ! car.steer ) { cp.on = false; return; }
	const lock = vehicle.sim ? vehicle.sim.lock : 0.6;
	car.steer.set( Math.max( - 1, Math.min( 1, vehicle.steer / lock ) ) );
	const on = cockpitView();
	if ( on !== cp.on ) { cp.on = on; audio.setCabin( on ); }
	// An open cockpit (the F1 car, cockpit.js driverSeen): the posed driver figure sits in the car in every view, in the car's
	// own overalls and helmet (Martin, 14 Dec 2026); the drawn stand-in helmet (car.js HELM) only shows until the figure is in.
	const seen = ! on && driverSeen( car.id );
	if ( car.body.userData.helmet ) car.body.userData.helmet.visible = ! on && ! ( seen && cp.driver && cp.body === car.body );
	// the detailed steering wheel (steering.js, 20..40 k triangles) is only seen from inside or through an open cockpit; behind
	// a closed car's glass on the light tiers it is not worth its triangles (14 Dec 2026, Martin's laptop), nor on Kerge its ~25 draw
	// calls (16 Dec 2026, Martin's phone benchmark: frame JS 20 ms, the CPU is what holds a phone back)
	car.steer.pivot.visible = on || seen || S.detail >= 3;
	if ( vehicle.gear !== cp.gear ) { if ( cp.gear !== 0 || vehicle.gear !== 0 ) cp.shiftT = 0; cp.gear = vehicle.gear; if ( on ) audio.clunk(); }
	cp.shiftT += dt;
	if ( ! on && ! seen ) { if ( cp.driver ) cp.driver.group.visible = false; cp.gauges.mesh.visible = false; return; }
	if ( ! cp.driver ) { if ( ! cp.loading ) { cp.loading = true; loadDriver().then( a => { if ( a ) cp.driver = new Driver( a ); } ); } return; }
	const D = cp.driver, st = car.steer;
	seatMove( dt );
	if ( cp.body !== car.body ) {

		cp.body = car.body;
		car.body.add( D.group );
		const mine = new Set(); D.group.traverse( o => mine.add( o ) ); st.pivot.traverse( o => mine.add( o ) ); mine.add( cp.gauges.mesh );
		cp.gauges.place( car.id, car.body, st, st.eye, o => mine.has( o ) );
		D.setSuit( car.id );

	}

	D.group.visible = true; cp.gauges.mesh.visible = on || !! st.digi; D.showHead( ! on ); // (the head is the camera in the cockpit view)
	const sh = st.paddle ? 0 : shiftCurve( cp.shiftT ); // paddles on the wheel (the F1 car): both hands stay on it, no clutch foot
	const knob = new THREE.Vector3( st.C.x - st.side * 0.34, st.C.y - 0.3, st.C.z - 0.16 );
	// the rim may slide through the hands only when the wheel winds back with the steering let go, or in a quick flick of
	// opposite lock in a slide (Martin, 14 Dec 2026); otherwise the hands turn with it (cockpit.js handsOn)
	const dAng = st.angle - ( cp.angle0 ?? st.angle ); cp.angle0 = st.angle;
	const rate = Math.abs( dAng ) / Math.max( dt, 1e-3 );
	const letGo = Math.abs( ctl.steer ) < 0.12 && Math.abs( st.angle ) > 0.05 && Math.sign( dAng ) === - Math.sign( st.angle );
	const flick = ( vehicle.drift || 0 ) > 0.4 && rate > 7;
	D.pose( { dt, slide: letGo || flick, eye: seatEye(), C: st.C, N: st.N, R: st.R, side: st.side, angle: st.angle, shift: sh, knob, thr: ctl.throttle, brk: ctl.brake, clu: Math.max( sh, ctl.clutch ? 1 : 0 ) } );
	cp.gauges.update( dt, { rpm: vehicle.rpm, redline: vehicle.redline || 7000, kmh: Math.abs( vehicle.speed ) * 3.6, gear: vehicle.gear === - 1 ? 'R' : vehicle.gear === 0 ? 'N' : String( vehicle.gear ), thr: ctl.throttle, boost: vehicle.boost || 0, fuel: game.tank ?? 0.7 } );

}

const driven = () => zooTrain.riding ? zooTrain.body : vehicle; // whom the camera follows and the speedometer reads: the car, or the zoo's train
function updateCamera( dt ) {

	const vehicle = driven();


	postMat.uniforms.uRush.value = 0; // (set again below while driving)

	if ( spawning ) {

		const a = spawning.at, t = 0.7; // behind the trip screen the camera stands still
		camera.position.set( a.x + Math.sin( t ) * 220, world.height( a.x, a.z ) + 170, a.z + Math.cos( t ) * 220 );
		camera.lookAt( a.x, world.height( a.x, a.z ), a.z );
		return;

	}

	const p = vehicle.vpos;
	if ( ! inMenu ) unframe( camera );
	if ( inMenu ) {

		// the car parked in the city, the camera drifting slowly around it
		menuAng += dt * 0.1;
		const c = frameContent( camera, dt ), H = innerHeight;
		const fov = c.w < c.h * 1.15 ? 50 : 42;
		if ( camera.fov !== fov ) { camera.fov = fov; camera.updateProjectionMatrix(); }
		const tn = Math.tan( fov * Math.PI / 360 ), R = Math.max( 8.2, 2.9 / ( tn * c.w / H ), 1.6 / ( tn * c.h / H ) );
		camera.position.set( p.x + Math.sin( menuAng ) * R, p.y + 1.2 + R * 0.04, p.z + Math.cos( menuAng ) * R );
		const gy = world.ground( camera.position.x, camera.position.z, p.y + 2 ) + 0.5;
		if ( camera.position.y < gy ) camera.position.y = gy;
		camera.lookAt( p.x, p.y + 0.5, p.z );
		camPos.copy( camera.position ); camLook.copy( p ); camYaw = vehicle.yaw;
		return;

	}

	if ( rescue.show( camera ) ) { camPos.copy( camera.position ); camLook.copy( p ); camYaw = vehicle.yaw; return; } // the fire engine or the ambulance on its way out of the bay
	if ( wash.show ) { wash.showCamera( camera, dt ); camPos.copy( camera.position ); camLook.copy( p ); camYaw = vehicle.yaw; return; } // a drive-through's show: its own cameras inside the hall (src/wash-show.js)
	if ( wash.gun ) { wash.camera( camera, vehicle, dt ); camPos.copy( camera.position ); camLook.copy( p ); return; } // a self-service wash: round the car, turned with the steering

	if ( game.cine ) {

		// viewpoint, in the manner of a checkpoint view in an open-world game: a slow drone shot. It starts low and wide behind
		// the car, looking the way of the view, swings round the car and climbs, and keeps the horizon in the picture:
		// it looks far past the car, never steeply down at it. Buildings in the way pull the camera in.
		const c = game.cine, k = Math.min( 1, c.t / c.dur ), e = k * k * ( 3 - 2 * k );
		// the flight Martin drew on the work map (src/view-flight.js): along his curve, always looking at his target, over any roof in the way
		if ( c.path ) {

			if ( ! c.fly ) c.fly = makeFlight( c.path, ( x, z ) => world.height( x, z ), ( x, z, y ) => {

				_cineO.set( x, y + 120, z ); _cineD.set( 0, - 1, 0 );
				const h = world.raycast( _cineO, _cineD, 121 );
				return h ? y + 120 - h.distance : null;

			} );
			const P = c.fly.at( e ), A = c.fly.aim, f = 58;
			camera.position.set( P[ 0 ], P[ 1 ], P[ 2 ] ); camera.lookAt( A[ 0 ], A[ 1 ], A[ 2 ] );
			camera.fov = camera.aspect < 1 ? 75 : f; camera.updateProjectionMatrix();
			if ( ! c.fog ) { c.fog = [ scene.fog.near, scene.fog.far ]; scene.fog.near = Math.max( 700, scene.fog.near ); scene.fog.far = Math.max( 2200, scene.fog.far ); }
			cineFog = c.fog; camPos.copy( camera.position ); camLook.copy( p );
			return;

		}
		// a viewpoint with a camera of its own (Pakri: from far out over the sea in towards the lighthouse on its cliff)
		if ( c.shot ) {

			const q = c.shot, f = q.fov0 + ( q.fov1 - q.fov0 ) * e, m = ( a, b ) => a + ( b - a ) * e;
			camera.position.set( m( q.p0[ 0 ], q.p1[ 0 ] ), m( q.p0[ 1 ], q.p1[ 1 ] ), m( q.p0[ 2 ], q.p1[ 2 ] ) );
			camera.lookAt( m( q.a0[ 0 ], q.a1[ 0 ] ), m( q.a0[ 1 ], q.a1[ 1 ] ), m( q.a0[ 2 ], q.a1[ 2 ] ) );
			camera.fov = camera.aspect < 1 ? Math.min( 75, f * 1.35 ) : f; camera.updateProjectionMatrix();
			if ( ! c.fog ) { c.fog = [ scene.fog.near, scene.fog.far ]; scene.fog.near = Math.max( 700, scene.fog.near ); scene.fog.far = Math.max( 2200, scene.fog.far ); } // the light tiers' haze ends short of the cliff
			cineFog = c.fog; camPos.copy( camera.position ); camLook.copy( p );
			return;

		}
		const dx = c.lx - c.x, dz = c.lz - c.z, l = Math.hypot( dx, dz ) || 1;
		const th = Math.atan2( - dx / l, - dz / l ) + e * 1.9, wx = Math.sin( th ), wz = Math.cos( th );
		const R = 52 + e * 62, Hh = 6 + e * 36;
		_cineO.set( c.x, c.y + 4, c.z );
		_cineD.set( wx * R, Hh - 4, wz * R );
		const full = _cineD.length();
		_cineD.divideScalar( full );
		const hit = world.raycast( _cineO, _cineD, full + 4 );
		const want = hit ? Math.max( 0.18, Math.min( 1, ( hit.distance - 3 ) / full ) ) : 1;
		c.k += ( want - c.k ) * Math.min( 1, dt * ( want < c.k ? 8 : 2 ) );
		const cx = c.x + wx * R * c.k, cz = c.z + wz * R * c.k;
		const cy = Math.max( c.y + 4 + ( Hh - 4 ) * c.k, world.ground( cx, cz, c.y + 40 ) + 3.5 );
		camera.position.set( cx, cy, cz );
		camera.lookAt( c.x - wx * R * 0.5, c.y + 8 + e * 8, c.z - wz * R * 0.5 );
		if ( camera.fov !== 60 ) { camera.fov = 60; camera.updateProjectionMatrix(); }
		camPos.copy( camera.position ); camLook.copy( p );
		return;

	}

	if ( cineFog ) { scene.fog.near = cineFog[ 0 ]; scene.fog.far = cineFog[ 1 ]; cineFog = null; camPos.copy( p ); camPos.y += 4; camYaw = vehicle.yaw; camera.fov = 55; camera.updateProjectionMatrix(); } // the shot is over: straight back behind the car

	// the drone's picture (src/drone.js); when it ends the driving camera starts straight behind the car, as after a viewpoint's shot
	if ( drone.on && drone.view ) { drone.camera( camera ); camPos.copy( camera.position ); camLook.copy( p ); droneCam = true; return; }
	if ( droneCam ) { droneCam = false; camPos.copy( p ); camPos.y += 4; camYaw = vehicle.yaw; camera.fov = 55; camera.updateProjectionMatrix(); }

	// follow the direction of travel when sliding, so drifts look good
	const vh = _v.set( vehicle.vel.x, 0, vehicle.vel.z );
	let yaw = vehicle.yaw;
	if ( vh.length() > 4 && vehicle.speed > 0 ) {

		const vy = Math.atan2( vh.x, vh.z );
		let d = Math.atan2( Math.sin( vy - yaw ), Math.cos( vy - yaw ) );
		yaw += d * 0.62;

	}

	let dy = yaw - camYaw;
	dy = Math.atan2( Math.sin( dy ), Math.cos( dy ) );
	camYaw += dy * Math.min( 1, dt * 4 );
	let c = CAMS[ S.cam ]; if ( c.cockpit && vehicle.spec.moto ) c = CAMS[ 2 ]; if ( zooTrain.riding && ( c.cockpit || c.hood || c.bumper ) ) c = CAMS[ 5 ];
	orbit.idle += dt;
	if ( lookHeld ) orbit.idle = 0; // the view stays where you hold it
	if ( orbit.idle > 1.6 && Math.abs( vehicle.speed ) > 2 ) {

		const k = 1 - Math.exp( - dt * 2.5 );
		orbit.yaw -= orbit.yaw * k; orbit.pitch -= orbit.pitch * k;

	}

	{ const near = c.cockpit ? 0.06 : 0.3; if ( camera.near !== near ) { camera.near = near; camera.updateProjectionMatrix(); } }
	if ( c.cockpit && car && car.steer ) {

		// at the driver's eyes, riding on the shell (it pitches and rolls on the springs); the head turns into the corner a
		// little by itself, the right stick / mouse look around
		// (the scene itself may carry a transform: work in the car's own chain, as the other views do)
		camera.position.copy( seatEye() ).applyQuaternion( car.body.quaternion ).add( car.body.position ).applyQuaternion( car.root.quaternion ).add( car.root.position );
		const want = Math.max( - 0.35, Math.min( 0.35, vehicle.steer * 0.5 + vehicle.angVel.y * 0.06 ) ) * Math.min( 1, Math.abs( vehicle.speed ) / 4 + 0.3 );
		cp.look += ( want - cp.look ) * Math.min( 1, dt * 3 );
		camera.quaternion.copy( car.root.quaternion ).multiply( car.body.quaternion );
		camera.quaternion.multiply( _cq.setFromAxisAngle( UP, Math.PI + orbit.yaw + cp.look ) );
		camera.rotateX( - 0.06 - orbit.pitch * 0.6 );
		const spd = Math.abs( vehicle.speed ), RK = [ 0, 1, 1.8 ][ S.rush ] || 0;
		camFeel.rush += ( Math.min( 1, Math.max( 0, ( spd - 25 ) / 40 ) ) * RK - camFeel.rush ) * Math.min( 1, dt * 2 );
		postMat.uniforms.uRush.value = camFeel.rush * 0.025;
		camera.fov += ( S.cfov + Math.min( 5, spd * 0.08 ) * Math.min( 1, RK ) + NOS.on * 4 - camera.fov ) * Math.min( 1, dt * 3 );
		camera.updateProjectionMatrix();
		return;

	}

	if ( c.hood || c.bumper || c.cockpit ) {

		const q = vehicle.quat;
		// the cameras on the car ride on its shell: the nose rises and dives, the body leans (bodymotion.js)
		const hd = c.hood || c.cockpit;
		camera.position.copy( bodyMotion.point( ( cam0( hd ) || new THREE.Vector3( 0, hd ? 0.68 : 0.05, hd ? 0.35 : 2.25 ) ) ).applyQuaternion( q ).add( p ) );
		camera.quaternion.copy( q ).multiply( bodyMotion.q ).multiply( new THREE.Quaternion().setFromAxisAngle( UP, Math.PI + orbit.yaw ) );
		if ( vehicle.spec.moto && vehicle.moto && ! vehicle.moto.fall ) camera.rotateZ( - vehicle.moto.lean * 0.6 ); // (the rider holds his head up: the horizon tips less than the bike)
		camera.rotateX( - 0.05 - ( hd && vehicle.spec.moto ? 0.12 : 0 ) - orbit.pitch * 0.6 );
		const spd = Math.abs( vehicle.speed ), RK = [ 0, 1, 1.8 ][ S.rush ] || 0;
		camFeel.rush += ( Math.min( 1, Math.max( 0, ( spd - 25 ) / 40 ) ) * RK - camFeel.rush ) * Math.min( 1, dt * 2 );
		postMat.uniforms.uRush.value = camFeel.rush * 0.032;
		camera.fov += ( ( hd ? 70 : 74 ) + Math.min( 9, spd * 0.15 ) * Math.min( 1, RK ) + NOS.on * 6 - camera.fov ) * Math.min( 1, dt * 3 );
		camera.updateProjectionMatrix();
		return;

	}

	const oy = camYaw + orbit.yaw;
	const f = new THREE.Vector3( Math.sin( oy ), 0, Math.cos( oy ) );
	const sp = Math.abs( vehicle.speed );
	// a long, tall car (spec `camBack` / `camUp`, metres: the Vandura's tail is 3.15 m behind its middle and its roof 2.2 m up) takes
	// the chase views further back and higher, or the nearest ones sit inside it
	const cs = specOf( S.car ) || {}, cUp = c.up + ( cs.camUp || 0 );
	const bk = c.back + ( cs.camBack || 0 ) + ( c.fixed ? 0 : sp * ( c.near ? 0.022 : 0.04 ) );
	const arm = Math.hypot( bk, cUp ), raw = Math.atan2( cUp, bk ) + orbit.pitch, el = Math.max( 0.04, Math.min( 1.45, raw ) );
	// pulled lower than the ground allows, the camera stays down by the road and tilts up instead: towers, hotels, bridges from
	// below (Martin, 23 Dec 2026)
	const tiltUp = Math.max( 0, 0.04 - raw ), low = Math.min( 1, tiltUp * 4 );
	const want = p.clone().addScaledVector( f, - arm * Math.cos( el ) ).addScaledVector( UP, arm * Math.sin( el ) );
	if ( dt > 0 ) {

		const F = camFeel, vs = vehicle.speed;
		F.g += ( Math.max( - 1.5, Math.min( 1.5, ( vs - F.lastV ) / dt / 9.81 ) ) - F.g ) * Math.min( 1, dt * 3 );
		F.lastV = vs;
		// a sudden change of the body's vertical speed (a kerb, a landing) knocks the camera down, then it springs back
		const dv = vehicle.vel.y - F.vy; F.vy = vehicle.vel.y;
		if ( dv < - 0.4 ) F.bump = Math.min( 0.35, F.bump + ( - dv - 0.4 ) * 0.08 );
		F.bump *= Math.exp( - dt * 6 );
		F.t += dt;
		// speed effects (Seaded > Kiiruseefektid): the camera leans a little into the turn with the side force, the picture's
		// edges streak from 90 km/h (look pass only), the view widens a touch more under hard acceleration
		const RK = [ 0, 1, 1.8 ][ S.rush ] || 0;
		// the lean in a turn (Seaded > Kaamera kallutus; 11 Dec 2026, a player: leaning out of the turn felt like a loose
		// neck). The old camera rolled into the turn, so the picture (the horizon) tipped out of it. Now the camera rolls
		// with the body (outward) and the picture tips into the turn, about 1.3 deg at 1 g, from the side force smoothed over
		// ~0.25 s so a quick flick does not rock it. Its own setting now, not part of the speed effects
		const latG = Math.max( - 1.3, Math.min( 1.3, vehicle.angVel.y * vs / 9.81 ) );
		F.lat = ( F.lat || 0 ) + ( latG - ( F.lat || 0 ) ) * Math.min( 1, dt * 4 );
		F.roll += ( - F.lat * 0.023 * S.tilt * Math.min( 1, sp / 12 ) - F.roll ) * Math.min( 1, dt * 6 );
		F.rush += ( Math.min( 1, Math.max( 0, ( sp - 25 ) / 40 ) ) * RK - F.rush ) * Math.min( 1, dt * 2 );
		postMat.uniforms.uRush.value = F.rush * 0.032 + NOS.on * 0.02;

	}

	if ( ! c.fixed ) want.addScaledVector( f, - camFeel.g * 0.45 * Math.min( 1, sp / 6 ) );
	want.y -= camFeel.bump;
	const from = p.clone().addScaledVector( UP, 1.4 );
	const to = want.clone().sub( from );
	const dist = to.length();
	to.normalize();
	const hit = world.raycast( from, to, dist );
	if ( hit ) want.copy( from ).addScaledVector( to, Math.max( cs.camBack ? 3.4 + cs.camBack : 2, hit.distance - 0.6 ) ); // (under a low slab the ray ends 3 m back: behind a long car's tail, not in it)
	// stay above what the car drives on, and under a tunnel ceiling or a deck the car is beneath
	const gy = world.ground( want.x, want.z, p.y + 2 ) + 0.8 - low * 0.4;
	if ( want.y < gy ) want.y = gy;
	const top = Math.min( roads.ceiling( p.x, p.z, p.y ), roads.ceiling( want.x, want.z, p.y ), roads.ceiling( ( p.x + want.x ) / 2, ( p.z + want.z ) / 2, p.y ) );
	if ( want.y > top - 0.5 ) { want.y = Math.max( gy - 0.3, top - 0.5 ); if ( top - p.y < 7 ) { const y = want.y; want.lerp( p, cs.camBack ? 0.15 : 0.35 ); want.y = y; } }

	camPos.lerp( want, 1 - Math.exp( - dt * ( orbit.idle < 0.3 ? 20 : 8 ) ) );
	camLook.lerp( p.clone().addScaledVector( UP, 0.9 ).addScaledVector( f, c.look ), 1 - Math.exp( - dt * 14 ) );
	camera.position.copy( camPos );
	if ( vehicle.impact > 0.02 ) {

		camera.position.x += ( Math.random() - 0.5 ) * vehicle.impact * 0.5;
		camera.position.y += ( Math.random() - 0.5 ) * vehicle.impact * 0.5;

	}

	// a faint shake at speed
	if ( sp > 30 ) { const k = Math.min( 1, ( sp - 30 ) / 30 ) * ( 0.03 + 0.012 * S.rush ), T = camFeel.t; camera.position.x += ( Math.sin( T * 13.1 ) + Math.sin( T * 21.7 + 1 ) ) * k * 0.5; camera.position.y += ( Math.sin( T * 17.3 + 2 ) + Math.sin( T * 29.9 ) ) * k * 0.5; }

	camera.lookAt( camLook );
	if ( tiltUp ) camera.rotateX( tiltUp );
	if ( camFeel.roll ) camera.rotateZ( camFeel.roll );
	camera.fov += ( ( c.near ? 60 : 55 ) + ( c.fixed ? Math.min( 5, sp * 0.085 ) + NOS.on * 3 : Math.min( 20, sp * 0.34 ) + Math.max( 0, camFeel.g ) * 3.2 * Math.min( 1, S.rush ) * Math.min( 1, sp / 15 ) + NOS.on * 7 ) - camera.fov ) * Math.min( 1, dt * 3 );
	camera.updateProjectionMatrix();

}

function cycleCam() { if ( vr && vr.on ) { vr.centre = true; return; } // (in the headset: look straight ahead again)
	 const i = CAM_ORDER.indexOf( S.cam ); S.cam = CAM_ORDER[ ( i + 1 ) % CAM_ORDER.length ]; store.set( 'camv', S.cam ); toast( t( CAMS[ S.cam ].name ) ); }

// ---------- HUD ----------

function hideStatus() { $( 'status' ).style.display = 'none'; }

let toastT = 0, phoneHud = null; // phoneHud: set on a touch screen once the game is there
function toast( t, ms = 1300 ) { const el = $( 'toast' ); el.textContent = t; el.style.opacity = 1; feedTop(); clearTimeout( toastT ); toastT = setTimeout( () => { el.style.opacity = 0; feedTop(); }, ms ); }
// Top centre is the one place for short messages (Martin, 14 Dec 2026: the left edge had the street name, the XP chip, the
// goal card and the XP feed on top of each other). The toast and the XP / Boonusklass feed stack under whatever already
// holds the top centre: the race timer (#mode), the courier prompt, a courier task card that sits up top on phones, the slim
// level-up row in a race.
function topSlot() {

	let y = hudSlot();
	for ( const id of isTouch ? [ 'rp-offer', 'cprompt', 'zprompt', 'unlock', 'tlnbar', 'lvlup' ] : [ 'navcard', 'rp-offer', 'cprompt', 'ctask', 'lvlup' ] ) {

		const el = $( id );
		if ( ! el || ! el.classList.contains( 'on' ) || ( id === 'lvlup' && ! el.classList.contains( 'mini' ) ) ) continue;
		const r = el.getBoundingClientRect();
		if ( r.height && r.top < innerHeight * 0.4 && r.left < innerWidth / 2 && r.right > innerWidth / 2 ) y = Math.max( y, Math.round( r.bottom + 8 ) );

	}
	return y;

}
function feedTop() {

	const y = topSlot(), ts = $( 'toast' ), on = ts.style.opacity === '1';
	ts.style.top = y + 'px';
	const m = $( 'fdmeters' ), my = on ? y + ts.offsetHeight + 6 : y, mh = m.offsetHeight; // the XP and insurance scales, then the lines
	m.style.top = my + 'px';
	$( 'xpfeed' ).style.top = ( mh ? my + mh + 4 : my ) + 'px';

}

const tctx = $( 'tacho' ).getContext( '2d' );
const FONT = '"Barlow Condensed", sans-serif';
function applyTacho() {

	const el = $( 'tacho' ), bar = S.tacho === 1;
	el.classList.toggle( 'bar', bar );
	el.width = bar ? ( isTouch ? 480 : 1200 ) : 500; el.height = bar ? ( isTouch ? 200 : 132 ) : 500;
	placeWidgets();
	if ( started ) drawTacho(); // resizing wiped the canvas: behind the pause menu nothing else would redraw it

}

const BOXTAG = { auto: 'AUTO', semi: 'SEMI', manual: 'MANUAAL' };
// Digital strip: gear, speed, a segmented rev bar with the red line, boost, gearbox and handbrake in one low band
// that can sit in the middle of the screen without covering the road.
// the revs the tacho shows: on the limiter with the foot down the needle hammers as the voice does (engine-worklet limOn)
function shownRpm() {

	const r = vehicle.rpm;
	if ( r < ( vehicle.limit || 7500 ) - 80 || ctl.throttle <= 0.3 ) return r;
	const ph = ( performance.now() / 1000 * 11 ) % 1, drop = Math.max( 250, ( vehicle.redline || 7000 ) * 0.05 );
	return r - drop * ( ph < 0.5 ? ph / 0.5 : 1 - ( ph - 0.5 ) / 0.5 );

}

function drawTachoBar() {

	const rpmS = shownRpm();

	const c = tctx, W = 1200, H = 132;
	c.clearRect( 0, 0, W, H );
	c.beginPath(); c.roundRect( 1, 1, W - 2, H - 2, 14 );
	c.fillStyle = 'rgba(12,13,15,.8)'; c.fill();
	c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.15)'; c.stroke();
	const hot = rpmS > vehicle.redline - 250;
	c.textBaseline = 'middle';
	// gear
	const g = vehicle.gear === - 1 ? 'R' : vehicle.gear === 0 ? 'N' : String( vehicle.gear );
	c.textAlign = 'center'; c.font = `700 104px ${FONT}`; c.fillStyle = hot ? '#e0442e' : '#ffffff';
	c.fillText( g, 70, H / 2 + 6 );
	c.fillStyle = 'rgba(255,255,255,.13)'; c.fillRect( 136, 22, 2, H - 44 );
	// speed
	c.textAlign = 'right'; c.font = `600 92px ${FONT}`; c.fillStyle = limitColor();
	c.fillText( Math.round( Math.abs( driven().speed ) * 3.6 ), 318, H / 2 + 6 );
	drawLimit( c, 358, 50, 30 );
	c.textAlign = 'left'; c.font = `500 22px ${FONT}`; c.fillStyle = '#8d939c';
	c.fillText( 'KM/H', 334, H / 2 + ( limits.limit ? 36 : 30 ) );
	c.fillStyle = 'rgba(255,255,255,.13)'; c.fillRect( 398, 22, 2, H - 44 );
	// revs: 48 segments, the red zone marked, thousands underneath
	const max = Math.ceil( ( vehicle.limit + 300 ) / 1000 ) * 1000;
	const x0 = 424, x1 = 944, n = 48, sw = ( x1 - x0 ) / n;
	for ( let i = 0; i < n; i ++ ) {

		const r = ( i + 0.5 ) / n * max, on = r <= rpmS, red = r >= vehicle.redline;
		c.fillStyle = on ? ( red || hot ? '#e0442e' : '#eceef1' ) : red ? 'rgba(224,68,46,.3)' : 'rgba(255,255,255,.1)';
		c.fillRect( x0 + i * sw, 28, sw - 3, 46 );

	}

	c.textAlign = 'center'; c.font = `600 22px ${FONT}`;
	for ( let r = 0; r <= max; r += 1000 ) { c.fillStyle = r >= vehicle.redline ? '#e0442e' : '#8d939c'; c.fillText( r / 1000, x0 + r / max * ( x1 - x0 ), 98 ); }
	c.textAlign = 'right'; c.font = `600 22px ${FONT}`; c.fillStyle = '#8d939c';
	c.fillText( 'x1000', x1, 118 );
	c.fillStyle = 'rgba(255,255,255,.13)'; c.fillRect( 966, 22, 2, H - 44 );
	// gearbox, boost, handbrake
	c.textAlign = 'left'; c.font = `600 24px ${FONT}`;
	c.fillStyle = vehicle.auto ? '#f4c27a' : '#8d939c';
	c.fillText( BOXTAG[ vehicle.box ], 988, 40 );
	{ const fl = hudFlags(); if ( fl.length ) { c.textAlign = 'right'; let x = 1176; c.font = `700 24px ${FONT}`; for ( const [ txt, col ] of fl ) { c.fillStyle = col; c.fillText( txt, x, 40 ); x -= c.measureText( txt ).width + 12; } c.textAlign = 'left'; } }
	c.font = `500 20px ${FONT}`; c.fillStyle = '#8d939c';
	{ const [ n, u ] = game.use.text(); c.fillStyle = game.use.color(); c.font = `700 24px ${FONT}`; c.fillText( n, 988, 72 ); const w = c.measureText( n ).width; c.fillStyle = '#8d939c'; c.font = `500 18px ${FONT}`; c.fillText( u, 988 + w + 5, 73 ); } // consumption right now (the segments already show the revs)
	c.font = `500 20px ${FONT}`; c.fillStyle = '#8d939c';
	for ( const [ y, v, col ] of [ [ 56, ctl.brake, '#e0442e' ], [ 67, ctl.throttle, '#5fd08a' ] ] ) { c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect( 1104, y, 72, 6 ); c.fillStyle = col; c.fillRect( 1104, y, 72 * Math.max( 0, Math.min( 1, v ) ), 6 ); c.fillStyle = '#8d939c'; }
	if ( vehicle.spec.turbo ) {

		c.fillText( 'TURBO', 988, 102 );
		const bx = 1056, bw = 120;
		c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect( bx, 96, bw, 10 );
		c.fillStyle = vehicle.boost > 0.8 ? '#f4c27a' : '#9aa4b0';
		c.fillRect( bx, 96, bw * Math.max( 0, Math.min( 1, vehicle.boost ) ), 10 );

	}

	// nitro: the tank under the rev segments
	c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect( 424, 112, 400, 8 );
	c.fillStyle = NOS.on > 0 ? '#9fd4ff' : '#3d8bff'; c.fillRect( 424, 112, 400 * NOS.tank, 8 );
	c.textAlign = 'left'; c.font = `600 20px ${FONT}`; c.fillStyle = NOS.on > 0 ? '#9fd4ff' : '#8d939c'; c.fillText( vehicle.spec.jets ? 'ÕHK' : 'NOS', 834, 117 );

}

// the strip on a phone (23 Dec 2026): the wide one came out 190 px wide there and could not be read. Gear, speed, revs, nitro.
function drawTachoPhone() {

	const rpmS = shownRpm(), c = tctx, W = 480, H = 200, hot = rpmS > vehicle.redline - 250;
	c.clearRect( 0, 0, W, H );
	c.beginPath(); c.roundRect( 1, 1, W - 2, H - 2, 22 );
	c.fillStyle = 'rgba(13,16,22,.72)'; c.fill();
	c.textBaseline = 'middle'; c.textAlign = 'left';
	c.font = `700 124px ${FONT}`; c.fillStyle = hot ? '#e0442e' : '#f4c27a';
	c.fillText( vehicle.gear === - 1 ? 'R' : vehicle.gear === 0 ? 'N' : String( vehicle.gear ), 24, 78 );
	c.textAlign = 'right'; c.fillStyle = limitColor();
	c.fillText( Math.round( Math.abs( driven().speed ) * 3.6 ), 360, 78 );
	c.textAlign = 'left'; c.font = `600 42px ${FONT}`; c.fillStyle = '#a9b0ba'; if ( ! limits.limit ) c.fillText( 'KM/H', 374, 104, 84 );
	const fl = hudFlags()[ 0 ];
	drawLimit( c, 416, fl ? 94 : 72, fl ? 36 : 46 ); c.textAlign = 'left'; // the limit's sign in place of the unit
	if ( fl ) { c.font = `700 42px ${FONT}`; c.fillStyle = fl[ 1 ]; c.fillText( fl[ 0 ], 374, limits.limit ? 32 : 52, 84 ); }
	const max = Math.ceil( ( vehicle.limit + 300 ) / 1000 ) * 1000, n = 20, sw = 432 / n;
	for ( let i = 0; i < n; i ++ ) {

		const r = ( i + 0.5 ) / n * max, on = r <= rpmS, red = r >= vehicle.redline;
		c.fillStyle = on ? ( red || hot ? '#e0442e' : '#eceef1' ) : red ? 'rgba(224,68,46,.35)' : 'rgba(255,255,255,.14)';
		c.fillRect( 24 + i * sw, 142, sw - 5, 24 );

	}

	c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect( 24, 176, 427, 9 );
	c.fillStyle = NOS.on > 0 ? '#9fd4ff' : '#3d8bff'; c.fillRect( 24, 176, 427 * NOS.tank, 9 );

}

// lamps on the dial: handbrake, the clutch held, the wheelspin button (traction control let go)
function hudFlags() {

	const f = [];
	if ( ctl.handbrake ) f.push( [ 'P', '#e0442e' ] );
	if ( ctl.clutch || vehicle.clutchPedal ) f.push( [ t( 'SIDUR' ), '#f4c27a' ] );
	if ( ctl.spin ) f.push( [ 'TC OFF', '#f4c27a' ] );
	return f;

}

// the consumption gauge on the dial (Martin, 25 Dec 2026): an arc on the left inside the numbers, green / amber / red, filled to
// what the engine drinks right now, the number under its foot (src/fuel-use.js)
const USE_ZONES = [ [ 0, gaugeK( ECO ), 'rgba(95,208,138,.28)' ], [ gaugeK( ECO ), gaugeK( THIRSTY ), 'rgba(244,194,122,.28)' ], [ gaugeK( THIRSTY ), 1, 'rgba(224,68,46,.32)' ] ];
function drawUse( c, cx, cy ) {

	const U = game.use, u0 = Math.PI * 0.9, u1 = Math.PI * 1.42, at = k => u0 + ( u1 - u0 ) * k, r = 110, k = gaugeK( U.now );
	c.lineCap = 'butt'; c.lineWidth = 9;
	for ( const [ a, b, col ] of USE_ZONES ) { c.beginPath(); c.arc( cx, cy, r, at( a ), at( b ) - ( b < 1 ? 0.02 : 0 ) ); c.strokeStyle = col; c.stroke(); }
	if ( k > 0.01 ) { c.beginPath(); c.arc( cx, cy, r, u0, at( k ) ); c.strokeStyle = U.color(); c.stroke(); }
	const [ n, u ] = U.text();
	c.textAlign = 'center'; c.fillStyle = U.color(); c.font = `700 32px ${FONT}`; c.fillText( n, cx - 70, cy + 48 );
	c.fillStyle = '#8d939c'; c.font = `600 16px ${FONT}`; c.fillText( u, cx - 70, cy + 71 );

}

// the speed limit's sign on the dial and on the strip; it swells for a moment when the number changes
let limWas = 0, limT = - 9e9;
function drawLimit( c, x, y, r ) {

	const v = limits.limit; if ( ! v || zooTrain.riding ) { limWas = 0; return; }
	const now = performance.now(); if ( v !== limWas ) { limWas = v; limT = now; }
	const k = Math.max( 0, 1 - ( now - limT ) / 500 ); r *= 1 + 0.22 * k * k;
	c.beginPath(); c.arc( x, y, r, 0, Math.PI * 2 ); c.fillStyle = '#d8281e'; c.fill();
	c.beginPath(); c.arc( x, y, r * 0.77, 0, Math.PI * 2 ); c.fillStyle = '#f6f6f2'; c.fill();
	c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#16181c'; c.font = `700 ${ Math.round( r * ( v > 99 ? 0.86 : 1.06 ) ) }px ${FONT}`; c.fillText( v, x, y + r * 0.06 );

}
const limitColor = () => { const v = limits.limit, k = Math.abs( vehicle.speed ) * 3.6; return ! v || k <= v + 1 || zooTrain.riding ? '#ffffff' : k <= v + TOL ? '#f4c27a' : '#ff5a4a'; };

let tachoT = 0;
function drawTacho() {

	const rpmS = shownRpm();

	// at most 60 times a second (8 Dec 2026): a canvas redrawn whole every frame was the costliest HUD item, and at 120 FPS a
	// needle moving every other frame does not show
	const now = performance.now();
	if ( now - tachoT < 15 ) return;
	tachoT = now;
	if ( S.tacho === 1 ) return isTouch ? drawTachoPhone() : drawTachoBar();

	const c = tctx, W = 500, cx = 250, cy = 250, R = 220;
	c.clearRect( 0, 0, W, W );
	c.beginPath(); c.arc( cx, cy, R + 14, 0, Math.PI * 2 );
	c.fillStyle = 'rgba(12,13,15,.8)'; c.fill();
	c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.15)'; c.stroke();
	const max = Math.ceil( ( vehicle.limit + 300 ) / 1000 ) * 1000;
	const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
	const ang = r => a0 + ( a1 - a0 ) * Math.min( 1, r / max );
	// rev arc
	c.lineCap = 'butt';
	c.beginPath(); c.arc( cx, cy, R - 10, a0, a1 ); c.lineWidth = 10; c.strokeStyle = 'rgba(255,255,255,.08)'; c.stroke();
	const hot = rpmS > vehicle.redline - 250;
	c.beginPath(); c.arc( cx, cy, R - 10, a0, ang( rpmS ) ); c.lineWidth = 10; c.strokeStyle = hot ? '#e0442e' : '#eceef1'; c.stroke();
	c.beginPath(); c.arc( cx, cy, R - 26, ang( vehicle.redline ), a1 ); c.lineWidth = 6; c.strokeStyle = '#e0442e'; c.stroke();
	c.fillStyle = '#eceef1'; c.strokeStyle = 'rgba(255,255,255,.7)';
	c.font = `600 30px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
	for ( let r = 0; r <= max; r += 500 ) {

		const a = ang( r ), big = r % 1000 === 0;
		c.lineWidth = big ? 4 : 2;
		c.beginPath();
		c.moveTo( cx + Math.cos( a ) * ( R - ( big ? 52 : 42 ) ), cy + Math.sin( a ) * ( R - ( big ? 52 : 42 ) ) );
		c.lineTo( cx + Math.cos( a ) * ( R - 32 ), cy + Math.sin( a ) * ( R - 32 ) );
		c.stroke();
		if ( big ) { c.fillStyle = r >= vehicle.redline ? '#e0442e' : '#c9cdd3'; c.fillText( r / 1000, cx + Math.cos( a ) * ( R - 78 ), cy + Math.sin( a ) * ( R - 78 ) ); }

	}

	// needle
	const a = ang( rpmS );
	c.strokeStyle = '#e0442e'; c.lineWidth = 5; c.lineCap = 'round';
	c.beginPath(); c.moveTo( cx - Math.cos( a ) * 18, cy - Math.sin( a ) * 18 ); c.lineTo( cx + Math.cos( a ) * ( R - 34 ), cy + Math.sin( a ) * ( R - 34 ) ); c.stroke();
	c.beginPath(); c.arc( cx, cy, 10, 0, Math.PI * 2 ); c.fillStyle = '#e0442e'; c.fill();
	drawUse( c, cx, cy );
	if ( isTouch ) drawLimit( c, cx + 118, cy + 46, 60 ); else drawLimit( c, cx + 74, cy + 52, 35 ); // (a phone's dial is 118 px wide: the sign lies over its numbers there)
	// gear + speed
	const g = vehicle.gear === - 1 ? 'R' : vehicle.gear === 0 ? 'N' : String( vehicle.gear );
	c.fillStyle = hot ? '#e0442e' : '#ffffff';
	c.font = `700 120px ${FONT}`;
	c.fillText( g, cx, cy + 86 );
	c.fillStyle = limitColor();
	c.font = `600 54px ${FONT}`;
	c.fillText( Math.round( Math.abs( driven().speed ) * 3.6 ), cx, cy + 166 );
	c.font = `500 20px ${FONT}`;
	c.fillStyle = '#8d939c';
	c.fillText( 'KM/H', cx, cy + 200 );
	c.font = `600 22px ${FONT}`;
	c.fillStyle = vehicle.auto ? '#f4c27a' : '#8d939c';
	c.fillText( BOXTAG[ vehicle.box ], cx, cy - 62 );
	if ( vehicle.spec.turbo ) {

		const bw = 120, bx = cx - bw / 2, by = cy - 36;
		c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect( bx, by, bw, 6 );
		c.fillStyle = vehicle.boost > 0.8 ? '#f4c27a' : '#9aa4b0';
		c.fillRect( bx, by, bw * Math.max( 0, Math.min( 1, vehicle.boost ) ), 6 );

	}

	{ const fl = hudFlags(); if ( fl.length ) { c.font = `700 24px ${FONT}`; const ws = fl.map( ( [ txt ] ) => c.measureText( txt ).width ), tw = ws.reduce( ( a, b ) => a + b, 0 ) + 12 * ( fl.length - 1 ); let x = cx - tw / 2; c.textAlign = 'left'; fl.forEach( ( [ txt, col ], i ) => { c.fillStyle = col; c.fillText( txt, x, cy - 94 ); x += ws[ i ] + 12; } ); c.textAlign = 'center'; } }
	// nitro: an arc along the dial's open bottom
	c.lineCap = 'butt'; c.lineWidth = 9;
	const n0 = Math.PI * 0.68, n1 = Math.PI * 0.32;
	c.beginPath(); c.arc( cx, cy, R + 2, n0, n1, true ); c.strokeStyle = 'rgba(255,255,255,0.12)'; c.stroke();
	if ( NOS.tank > 0.005 ) { c.beginPath(); c.arc( cx, cy, R + 2, n0, n0 - ( n0 - n1 ) * NOS.tank, true ); c.strokeStyle = NOS.on > 0 ? '#9fd4ff' : '#3d8bff'; c.stroke(); }
	// pedals: how far the brake (left, red) and the throttle (right, green) are pressed
	for ( const [ x, v, col ] of [ [ cx - 92, ctl.brake, '#e0442e' ], [ cx + 82, ctl.throttle, '#5fd08a' ] ] ) {

		const y0 = cy + 112, hh = 92, k = Math.max( 0, Math.min( 1, v ) );
		c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect( x, y0, 10, hh );
		c.fillStyle = col; c.fillRect( x, y0 + hh * ( 1 - k ), 10, hh * k );

	}

}

// ---------- maps ----------
const mini = new TileMap( $( 'mini' ), { labels: true, rotate: false } );
const big = new TileMap( $( 'bigc' ), { labels: true, rotate: false } );
mini.ico = isTouch ? 1.5 : 1.25; big.ico = 1.2; // service markers bigger on the small minimap (Martin, 21 Dec 2026: could not tell them apart)
big.places = PLACES.map( p => { const { E, N } = toLest( p.lat, p.lon ); return { name: p.name, E, N }; } );
big.cursor = true;
big.bound = mini.bound = 1; // in colour: where you can drive and teleport; grey: outside the game
let mapOpen = false;
const launch = new Launch( { xp, el: $( 'launch' ), t } );
const game = new Game( { scene, world, roads, vehicle, store, audio, mini, big, xp,
	makeGhost: ( id, paint ) => makeGhostCar( id, paint ),
	paintOf: id => S.colors[ id ] || 0,
	fetchRival: ( id, who ) => account.ghost( id, who ),
	toast: t => toast( t ),
	// y: the height to stand at where there are floors over each other (the TV tower's ramp); quick: no trip screen
	goTo: ( x, z, yaw, exact, y, quick ) => { if ( career ) career.jumped( x, z ); keepYaw = yaw === undefined ? null : yaw; spawnAt( new THREE.Vector3( x, 0, z ), exact, quick ); if ( y !== undefined ) spawning.yRef = y; },
		onMap: () => { miniFW = 0; },
	onRun: () => { if ( hub ) { hub.runReset(); game.onAch && game.onAch( 'run' ); } },
	onFinish: o => { if ( o.kind === 'rescue' && ! o.id ) return; // (a random callout has no board: its notice is enough)
	 if ( o.kind === 'gym' ) { const c = circuitResult( game.run ); setTimeout( () => c && openResults( c ), 1500 ); return; } const daily = career && career.daily && o.kind === 'sprint'; setTimeout( () => openResults( { ...o, car: vehicle.spec.id, again: () => daily ? career.startDaily() : o.kind === 'rescue' ? rescue.start( o.job ) : o.kind === 'drag' ? game.startDrag() : o.kind === 'fb' ? game.startFootball() : o.kind === 'drift' ? game.startDrift( o.idx ) : game.startSprint( o.idx ) } ), 1500 ); },
	onTime: ( id, secs, car, data ) => { track( 'finish', id, car, secs, presetOf( S.aid ) === 'pro' ? 1 : 0 ); account.submit( id, secs, car, presetOf( S.aid ), undefined, data, S.colors[ car ] || 0 ); if ( career ) { career.onTime( id, secs ); if ( ! account.user ) career.askAccount( 'time' ); } },
	onFound: ( kind, i ) => { if ( kind === 'view' ) account.found( [ i ], [] ); else if ( kind === 'wash' ) { account.found( [], [], [], { wash: [ i ] } ); const q = WASHES.find( q => q.k === i ); track( 'wash', q ? q.ch : '', q ? WASH_KIND[ q.t ] : '', game.found.wash.size ); } else if ( kind === 'charge' ) { account.found( [], [], [], { charge: [ i ] } ); const q = CHARGERS.find( q => q.k === i ); track( 'charge', q ? q.brand : '', q ? String( q.kw ) : '', game.found.charge.size ); } else if ( kind === 'fuel' ) { account.found( [], [], [ i ] ); const st = STATIONS.find( q => q.k === i ); track( 'fuel', st ? st.chain : '', '', game.found.fuel.size ); } else { account.found( [], [ i ] ); badgeClaimed( townOfToken( i ) ); } },
	onScore: ( board, v, car ) => { if ( ! /^(speed|drift)$/.test( board ) ) track( 'record', board, car, v ); account.score( board, v, car, presetOf( S.aid ) ); },
	el: { mode: $( 'mode' ), pop: $( 'pop' ), count: $( 'count' ), card: $( 'card' ), flash: $( 'flash' ) } } );
gameRef = game;
game.shots = { 'Pakri tuletorn': PAKRI_SHOT, Teletorn: TOWER_SHOT }; // viewpoints with a camera of their own (updateCamera: c.shot)
// ---------- the live city (multiplayer stage 2, src/live.js + worker/live.js): other drivers in Tallinn right now ----------
store.set( 'live', 1 ); // one city, always online (15 Dec 2026): the old Peidus setting is gone, so it cannot stay switched off
const live = liveRef = new Live( { scene, camera, hud: $( 'hud' ), account, store, isTouch, specOf, worldToEN, ground: ( x, z, y ) => world.ready ? world.ground( x, z, y ) : y, setEnv: c => setEnv( c, envTex, 0.9 ) } );
addEventListener( 'visibilitychange', () => { if ( document.visibilityState === 'hidden' ) live.close(); else live.retryAt( 0 ); } );
// car football with others (stage 3): the match's messages and the ball ride the live socket (src/football.js, modes.js fbNet)
football.net = { ready: () => live.canPlay, me: () => live.me, send: o => live.sendText( o ), bin: b => live.sendBin( b ) };
live.onFb = j => { try { game.fbNet( j ); } catch ( e ) { console.warn( 'football net', e ); } };
live.onBall = v => { try { football.netBall( v ); } catch ( e ) { console.warn( 'football ball', e ); } };
game.onTeams = T => live.setTeams( T );
// the home screen: how many drive in the city right now (GET /api/live/count, kept 20 s at the edge); every 30 s in the menu
let liveCountT = 0, liveWho = { n: 0, players: [], rooms: [] }, liveWhoKey = '';
async function liveCount() {

	const el = $( 'hub-online' );
	if ( ! el ) return;
	if ( store.get( 'live', 1 ) === 0 ) { el.hidden = true; return; }
	try {

		const j = await ( await fetch( '/api/live/count' ) ).json();
		if ( ! j || j.off ) { el.hidden = true; return; }
		const n = Math.max( j.n || 0, live.state === 'on' ? live.others + 1 : 0 );
		el.classList.toggle( 'off', j.level >= 2 );
		$( 'hub-online-t' ).textContent = j.level >= 2 ? t( 'Live linn puhkab kuni' ) + ' ' + new Date( j.until ).toLocaleTimeString( getLang() === 'en' ? 'en-GB' : 'et-EE', { hour: '2-digit', minute: '2-digit' } )
			: n === 1 ? t( '1 sõitja linnas' ) : n + ' ' + t( 'sõitjat linnas' );
		el.hidden = false;
		if ( menuView === 'home' ) paintHomePanels();
		try {

			const w = await ( await fetch( '/api/live/who' ) ).json();
			if ( w && Array.isArray( w.players ) ) {

								const ok = q => q && typeof q.u === 'string' && Number.isFinite( q.x ) && Number.isFinite( q.z );
				liveWho = { n: n, players: w.players.filter( ok ), rooms: ( Array.isArray( w.rooms ) ? w.rooms : [] ).map( r => ( { id: String( r.id ), n: r.n | 0, cap: r.cap || 64, players: ( r.players || [] ).filter( ok ) } ) ) };
				const now = JSON.stringify( liveWho.rooms.map( r => [ r.id, r.n, r.players.map( q => q.u ) ] ) );
				if ( menuView === 'modes' && evCat === 'live' && now !== liveWhoKey ) buildModeList( false );
				liveWhoKey = now;

			}

		} catch { /* older worker: names come with the next deploy */ }

	} catch { el.hidden = true; }

}
setInterval( () => { if ( inMenu && document.visibilityState !== 'hidden' && ( ! liveCountT || performance.now() - liveCountT > 29000 ) ) { liveCountT = performance.now(); liveCount(); } }, 5000 );
const liveMe = { pos: null, quat: null, speed: 0, steer: 0, rpm: 0, brake: 0, reverse: false, smoke: false, nitro: 0, run: false, car: '', pi: 0, paint: 0, lv: 0, playing: false };
game.skijump = skijump;
game.drag = new Drag( scene, world, $( 'drag' ) );
drone = new Drone( { scene, world, el: $( 'drone' ), store, t, roof: () => { // how high the car's roof is over its place: one ray down on the model (at take-off and when it turns home)

	if ( ! car || ! car.root ) return 0;
	const p = vehicle.vpos, r = new THREE.Raycaster( new THREE.Vector3( p.x, p.y + 6, p.z ), new THREE.Vector3( 0, - 1, 0 ), 0, 6 ); r.layers.mask = - 1;
	const h = r.intersectObject( car.root, true ).find( q => q.point.y - p.y > 0.5 && q.point.y - p.y < 3 );
	return h ? h.point.y - p.y : 0;

} } );
game.onBox = on => { vehicle.setAssist( on ? { ...S.aid, box: 'manual' } : S.aid ); }; // hand shifts for the run, the player's own box after it
if ( isTouch ) phoneHud = new PhoneHud( { $, game, auto: () => vehicle.auto, place: y => { // what stands in the middle follows the cards above it

	for ( const id of [ 'unlock', 'zprompt', 'cprompt', 'rp-offer' ] ) { const el = $( id ); if ( el.classList.contains( 'on' ) && el.style.top !== y + 'px' ) el.style.top = y + 'px'; }
	feedTop();

} } );
game.keyName = id => isTouch ? '+' : loadScreen.names( id );
game.football = football; football.onGoal = ( L, e, who, age ) => game.fbGoal( L, e, who, age );
game.stunt = stuntpark;
hub = initHub( { ach: () => ach, achBadge, achName: n => achName( ACH_BY.get( n ) ), openAch: n => { setCareerTab( 'ach' ); if ( n ) achPage.open( n ); }, life: () => life, myPlaces, eventPic, $, game, xp, account, store, openEmblem: () => showView( 'emblem', { push: true } ), badges: myBadges, specOf, tokensFound, tokensAll, pathThumb, fmtTime, fmtDrag, boardInfo, peekCar, openEvent, showView: ( v, o ) => showView( v, { ...o, push: true } ),
	leaders: () => leadersNow(), districts: () => districtBadges(), carId: () => S.car, piOf: id => tunedPi( id ),
	setupLine: () => [ 'height', 'susp' ].map( k => { const o = OPTS[ k ]; return o ? `${t( o.label )}: ${t( o.names[ o.values.indexOf( o.get() ) ] ?? '' )}` : ''; } ).filter( Boolean ).join( ' | ' ),
	career: () => career, boonus: () => boonus, startDaily: () => { if ( ! career.dailyOf() || career.dailyOf().left <= 0 ) return; startGame(); career.startDaily(); } } );

// ---------- the daily streak (src/streak.js, 26 Dec 2026): the strip on top of Avaleht and the day's card ----------
{

	const ld = $( 'loading' ), shut = e => ! e || ! e.getClientRects().length || getComputedStyle( e ).visibility === 'hidden' || getComputedStyle( e ).opacity === '0';
	// a day's gift on screen (streak.js): its name and kind, its picture, and putting it on the car
	const KIND = { paint: 'Erivärv', wrap: 'Kujundus', sticker: 'Kleebis', wheel: 'Velg' }, TABLE = { paint: PAINTS, wrap: WRAPS, sticker: STICKERS }, LOOKS = LOOK_KINDS.flatMap( K => Object.keys( K ) );
	const giftView = {

		kind: g => t( KIND[ g.kind ] ),
		name: g => TABLE[ g.kind ] ? t( TABLE[ g.kind ][ g.id ].name ) : WHEEL_DATA[ g.id ].name,
		// the thing itself (gifts.webp, wheels.webp); onCar: how it looks on a car (looks.webp)
		pic: ( g, onCar ) => { const L = TABLE[ g.kind ] ? LOOKS : WHEEL_IDS; return [ TABLE[ g.kind ] ? onCar ? 'look' : 'gift' : 'wheel', `${ L.indexOf( g.id ) / ( L.length - 1 ) * 100 }% 0` ]; },
		fits: g => ( g.kind === 'wheel' && wheelPack( g.id ), carOpen( S.car ) ) && ( TABLE[ g.kind ] ? ! NO_LOOK.has( S.car ) : partFits( S.car, g.id ) ),
	};
	const kindOf = g => LOOK_KIND.indexOf( g.kind ), refit = () => { if ( showCar && showCar.id === S.car ) { fitWheels( showCar, gwPeek || undefined ); fitLook( showCar ); } };
	streak = initStreak( { root: $( 'v-streak' ), account, xp, specOf, audio, track, giftView, focus: e => focusOn( e ), signIn: () => openSignAsk( 'ask' ),
		ready: () => inMenu && menuView === 'home' && shut( ld ) && $( 'signask' ).hidden && ! $( 'buy' ).classList.contains( 'on' ) && document.visibilityState === 'visible',
		clear: () => $( 'signask' ).hidden,
		open: () => showView( 'streak', { push: menuView !== 'streak' } ), leave: () => menuBack(),
		carLine: id => { const I = CAR_INFO[ id ], en = getLang() === 'en', sp = specOf( id ); return [ I && I.year, `${ sp.hp } ${ t( 'hj' ) }`, DRIVE[ sp.drive ], I && I.engine[ en ? 1 : 0 ] ].filter( Boolean ).join( ' | ' ); },
		// the turntable wears the chosen day: a car's day is that car, a gift goes on the car the player drives (looked at, not put on)
		preview: p => {

			gview = null; gwPeek = null; gaPeek = null; gePeek = null; glPeek = null;
			if ( p.m ) gview = p.m.car === S.car ? null : p.m.car;
			else if ( giftView.fits( p.g ) ) { const i = kindOf( p.g ); if ( i >= 0 ) glPeek = [ i, p.g.id ]; else gwPeek = p.g.id; }
			// a sticker is on the door: the car turns its side
			const want = p.k === 'sticker' ? - 1.25 : p.k === 'wheel' ? - 0.95 : - 0.6, now = turntable.rotation.y; showTurn = want + Math.round( ( now - want ) / ( 2 * Math.PI ) ) * 2 * Math.PI; showIdle = - 4;
			refreshUI(); refit();

		},
		wearing: g => { const i = kindOf( g ); return i >= 0 ? lookOf( lookNow( S.car ) )[ i ] === g.id : wheelOf( S.car ) === g.id; },
		put: g => { const i = kindOf( g ); glPeek = null; gwPeek = null; if ( i >= 0 ) pickLook( i, g.id ); else pickWheel( g.id ); },
		drive: id => { if ( id && id !== S.car ) selectCar( id ); startGame(); },
		// the day's page tells of its car: no second notice for it
		changed: () => { for ( const m of STREAK_MILES ) if ( m.car && carOpen( m.car ) && ! shownUnlocks.has( m.car ) ) { shownUnlocks.add( m.car ); track( 'unlock', m.car, 'streak' ); store.set( 'unlocksShown', [ ...shownUnlocks ] ); }
			if ( shownParts ) { for ( const id of TUNE_PARTS ) if ( giftOpen( 'wheel', id ) && ! shownParts.has( id ) ) { shownParts.add( id ); track( 'unlock', 'gift', id ); } store.set( 'partsShown', [ ...shownParts ] ); }
			refreshUI(); streak.strip( $( 'hub-streak' ) ); } } );
	streak.strip( $( 'hub-streak' ) );
	resetReady.then( () => streak.check() );
	addEventListener( 'visibilitychange', () => { if ( document.visibilityState === 'visible' && inMenu ) streak.check(); } );
	setInterval( () => { if ( inMenu && menuView === 'home' && document.visibilityState === 'visible' ) streak.check(); }, 60000 ); // midnight in the open menu

}

// ---------- the career (src/career.js): districts, the next goal, onboarding, food, courier, street records, daily drive ----------
kindCSS();
// the fire engine and the ambulance (src/rescue.js): the vehicle is lent for a callout and the player's own car comes back after it
let lentFrom = null;
const rescue = new Rescue( { scene, world, game, vehicle, store, xp, toast, isTouch, track, setEnv: c => setEnv( c, envTex, 0.9 ), warm: c => warmUp( c.root ), fmt: fmtTime, keyName: a => loadScreen.names( a ), carId: () => S.car,
	audio: () => audio.ctx && audio.master && audio.ctx.state === 'running' ? { ctx: audio.ctx, out: audio.master } : null, level: () => audio.muted || ! started || inMenu || paused || spawning || replay || photo ? 0 : 1,
	loan: id => { if ( S.car !== id ) { lentFrom = lentFrom || S.car; selectCar( id, true ); } }, giveBack: () => { const id = lentFrom; lentFrom = null; if ( id && id !== S.car ) selectCar( id ); },
	addr: () => career.addr || career.loadAddr(), onDone: () => { checkUnlocks(); refreshUI(); } } );
game.rescue = rescue;
const beaconLabels = new BeaconLabels( $( 'hud' ) || document.body );
const career = new Career( { store, game, xp, account, vehicle, worldToEN, toLest, $, track, toast, isTouch, padSeen: () => padSeen, carOpen, specOf,
	selectCar: id => selectCar( id ), carId: () => S.car, fmtTime, hudSlot: () => hudSlot(),
	openAccount: () => { if ( ! paused && started && ! inMenu ) setPaused( true ); showView( 'settings', { tab: 'acct', push: true } ); },
	googleStart: () => account.googleStart(), googleOn: () => acGoogle,
	kmh: () => Math.abs( vehicle.speed ) * 3.6, busy: () => !! ( spawning || paused || mapOpen || photo || replay || inMenu ),
	submit: ( id, secs ) => account.submit( id, secs, S.car, presetOf( S.aid ), id.startsWith( 'st.' ) ? career.streetName( id ) : undefined ),
	onFound: ( kind, k ) => account.found( [], [], [], { [ kind ]: [ k ] } ),
	score: ( board, v ) => account.score( board, v, S.car, presetOf( S.aid ) ),
	onPolt: () => { checkUnlocks(); refreshUI(); } } );
// Boonusklass (src/boonus.js, Martin 14 Dec 2026): clean driving in every mode. A hit or the wrong side shows in the XP feed in
// red, a class change in the centre with the monthly premium; clean kilometres are worth 1.5 x XP.
const boonus = new Boonus( store, {
	hit: ( label, was ) => { xpPenalty( boonus.premium() - premiumAt( was ), label ); bkShow( was, boonus.level ); },
	cls: ( i, b ) => game.pop( `${t( 'Kindlustuse riskihinnang' )} ${CLASSES[ i ]}`, i > b ? 'good' : 'bad', 3, `${t( 'Kindlustuse kuumakse' )}: ${Math.round( boonus.premium() )} €` ),
} );
xp.mult = kind => career.mult() * ( kind === 'km' && boonus.clean ? 1.5 : 1 );
// neutral ground for the Boonusklass: the Boonusklass counts only in free roam and on Polt courier jobs (Martin, 14 Dec 2026);
// every timed run (circuits, sprints, gymkhana, drift, the ski jump) and the Harku stunt park are neutral: no points, no notes
// onto the trail, from the menu (want: whose board was opened) or from its light pillar: a player in a road car gets the Defender, or the enduro for its own board
function offStart( want ) {

	const P = specOf( S.car ), moto = want ? want === 'ktm300' : !! P.moto;
	if ( ! P.tyre || !! P.moto !== moto ) { selectCar( moto ? 'ktm300' : 'defender' ); toast( t( moto ? 'Rajale lähed enduroga' : 'Rajale lähed Defenderiga' ), 4000 ); }
	if ( offroad ) offroad.fresh();
	game.goTo( ...OFF_START, true );

}

// the trail is through (src/offroad.js): the time, its recording for the board, XP like a sprint of its length
function offDone( secs, rec ) {

	const id = vehicle.spec.id, BD = vehicle.spec.moto ? OFF_MOTO : OFF_BOARD, was = game.best( BD ), isBest = ! was || secs < was.t;
	xp.award( 'lap', 1.3, 'Maastikurada läbitud' ); if ( isBest && was ) xp.award( 'best' );
	game.onTime( BD, secs, id, game.recData( rec ) );
	if ( isBest ) store.set( 'best.' + BD, { t: secs, car: id } );
	game.pop( `${t( 'FINIŠ' )} | ${fmtTime( secs )}`, isBest ? 'good' : '', 4, isBest ? t( 'UUS PARIM' ) : t( 'parim' ) + ' ' + fmtTime( was.t ) );

}

const bkNeutral = () => !! game.run || !! ( offroad && offroad.near ) || !! ( game.zone && game.zone.stunt );
const bkDistrict = ( x, z ) => { const n = career.districtOf( x, z ); return DISTRICTS.findIndex( q => q.name === n ); };
let bkLaneT = 0, bkLane = null, bkDist = - 1, bkSendT = 60;

// ---------- the achievements (Martin, 20 Dec 2026): src/achievements.js counts, achieve-page.js shows, the worker keeps the tiers ----------
let achSendT = 0;
const ach = new Achievements( { store, game, vehicle, career, boonus, live, roads, world, ctl, life: () => life,
	lane: () => bkLane, limits: () => limits, district: () => bkDist >= 0 ? DISTRICTS[ bkDist ].name : '', street: () => streetName, carId: () => S.car,
	piClass: () => piClass( tunedPi( S.car ) ), stock: () => ! fittedParts( S.car ).length, lowest: () => S.height === 2, dirt: () => dirt.lvl, isEv: id => !! ( specOf( id ) || {} ).ev,
	layers: () => ( ownEmblem() || [] ).length, terrace: p => onTerrace( p ), buses: () => bussipark.buses,
	runway: ( x, z ) => airport.ramps.findIndex( r => Math.abs( x - r.lx ) < 14 && Math.abs( z - r.lz ) < 25 ),
	open: { wheels: () => WHEEL_ORDER.filter( wheelIsOpen ).length, discs: () => AERO.filter( a => a.slot === 'discs' && aeroIsOpen( a.id ) ).length, engine: () => ENGINE_IDS.filter( engineIsOpen ).length,
		cars: () => CAR_SPECS.filter( c => ! isHidden( c.id ) && carOpen( c.id ) ).length, carsAll: () => CAR_SPECS.filter( c => ! isHidden( c.id ) ).length,
		shops: () => shopsSeen.size, shopsAll: WORKSHOPS.length, crates: () => CRATES.length - crates.left(), secret: () => secrets.keys().length },
	places: { port: { x: 1500, z: - 1000 }, fall: { x: - 25250, z: 4795 }, song: { x: 3835, z: - 900 }, viru: { x: 575, z: 12 }, toompea: { x: - 36, z: 28 }, pakri: { x: - 39892, z: 5768 }, freedom: { x: 240, z: 356 }, ulemiste: { x: 3094, z: 1654 }, cliff: { x: - 23720, z: 2020 } },
	onTier: ( won, first ) => { achNotice.push( won, first ); for ( const [ a, k ] of won ) if ( ! first ) track( 'ach', String( a.n ), String( k ) ); achSendT = performance.now() + 4000; } } );
const achNotice = initAchNotice( { $, ach, top: () => topSlot(), sound: () => audio.bov && audio.bov( 0.7 ),
	busy: () => ! started || inMenu || spawning || mapOpen || !! photo || !! replay || !! game.cine || ( paused && ! hub.open ) || ulId || !! ( game.run && game.run.state !== 'done' && ! hub.open ) } );
const achPage = initAchPage( { $, ach, stats: () => account.achStats(), user: () => account.user, changed: () => { achSendT = performance.now() + 1200; paintCareerTabs(); } } );
railway.on = ( what, n ) => achEv( 'rail', { what, n } ); crossings.on = railway.on;
// a race's own train: it leaves with the green light and is alone on the rails (src/railrace.js)
railway.race = each => { const r = game.run, S = r && r.type === 'sprint' && r.S; if ( ! S || ! S.train || ! trip( S ) ) return false; const [ s, v ] = trainAt( S, r.state === 'run' || r.state === 'done' ? r.t : 0 ); each( 5, trip( S ).L, s, v ); return true; };
const achEv = ( kind, o ) => { if ( ! started || bench.on ) return; try { ach.ev( kind, o ); } catch ( e ) { achErr( e ); } };
let achBad = false;
function achErr( e ) { if ( achBad ) return; achBad = true; console.warn( 'achievements', e ); track( 'error', 'ach', String( e && e.message ).slice( 0, 80 ) ); } // counting must never stop the game
vehicle.onFell = ( tr, kind ) => achEv( 'fell', { tr, kind } );
game.onAch = achEv; xp.on.event = ( kind, n ) => achEv( 'xp', { kind, n } ); career.c.ach = achEv;
football.onOut = () => { if ( Math.hypot( vehicle.vel.x, vehicle.vel.z ) > 0.5 ) achEv( 'ballout' ); };
let achRowsT = 0;
function achTick( dt ) { // once a frame while driving

	try { ach.tick( dt ); } catch ( e ) { achErr( e ); }
	achNotice.tick( dt );

}
setInterval( () => { // the account: our tiers up (and the other devices' down), the places on the boards

	const now = performance.now();
	if ( ! account.user ) return;
	if ( achSendT && now > achSendT ) { achSendT = 0; account.achSend( { t: ach.t.join( '' ), pins: ach.pins, title: ach.title } ).then( j => { if ( j && typeof j.t === 'string' ) ach.merge( j.t ); } ); }
	if ( started && now > achRowsT ) { achRowsT = now + 600000; account.player( account.user ).then( P => { if ( P && P.rows ) ach.topRows( P.rows ); } ); }

}, 2000 );
// Karjäär's two tabs: Ülevaade (hub.js career) and Saavutused
let careerTab = 'main';
function paintCareerTabs() {

	const C = ach.counts();
	$( 'cr-ach-n' ).textContent = `${C.any}/${C.all}`;
	for ( const b of $( 'cr-tabs' ).children ) b.setAttribute( 'aria-selected', b.dataset.t === careerTab );
	$( 'career' ).hidden = careerTab !== 'main'; $( 'ach' ).hidden = careerTab !== 'ach';

}
function setCareerTab( id, focus ) { careerTab = id; paintCareerTabs(); if ( id === 'ach' ) { achPage.render(); paintCareerTabs(); if ( ! achSendT ) achSendT = 1; } else { ach.check( true ); paintCareerTabs(); hub.career(); } if ( focus ) focusOn( $( 'cr-tabs' ).querySelector( '[aria-selected=true]' ) ); }
for ( const b of $( 'cr-tabs' ).children ) b.onclick = () => setCareerTab( b.dataset.t, true );
const bkSent = {};
// the speed limit under the car (Martin, 26 Dec 2026: as Waze has it): src/speed-limits.js finds it, the dial shows the sign, the speed goes amber past it and red once it costs
const limits = new SpeedLimits();
fetch( '/limits.bin' ).then( r => r.ok ? r.arrayBuffer() : null ).then( b => { if ( b ) limits.load( b ); } ).catch( e => console.warn( 'limits', e ) );
function boonusTick( dt ) {

	const v = vehicle, sp = Math.hypot( v.vel.x, v.vel.z );
	bkLaneT -= dt;
	if ( bkLaneT <= 0 ) { // the lane test 10 times a second is plenty
		bkLaneT = 0.1;
		bkLane = sp > 0.5 && roads.laneAt ? roads.laneAt( v.pos.x, v.pos.z, v.pos.y, v.vel.x / sp, v.vel.z / sp ) : null;
		bkDist = bkDistrict( v.pos.x, v.pos.z );
	}
	limits.update( { dt, x: v.pos.x, z: v.pos.z, vx: v.vel.x, vz: v.vel.z, off: bkNeutral() } );
	boonus.update( { dt, speed: sp, ground: v.wheels.some( w => w.contact ), lane: bkLane, neutral: bkNeutral(), race: !! game.run, district: bkDist, limit: limits.limit, over: rescue.siren.on ? 0 : limits.over } ); // (with the siren on the signs do not bind)
	bkPaint();
	// the boards: every three minutes what changed (the week and district boards hold the latest value, not the best)
	bkSendT -= dt;
	if ( bkSendT <= 0 ) {
		bkSendT = 180;
		if ( account.user ) for ( const q of boonus.scores( i => DISTRICTS[ i ] ) ) if ( bkSent[ q.board ] !== q.v ) { bkSent[ q.board ] = q.v; account.score( q.board, q.v, S.car, presetOf( S.aid ) ); }
	}

}

// ---------- XP: the bar under the level chip, the +XP lines, the level-up banner, the sync with the account ----------
// The ghost car: a see-through copy of a car model, one per car id
const ghostCars = new Map();
// ---------- challenges: ?ghost=<board>~<player> opens the event with that player's ghost picked ----------
function shareDare( board, title, secs ) {

	const url = location.origin + '/?ghost=' + encodeURIComponent( board + '~' + account.user );
	const text = t( 'Proovi mu aega' ) + ': ' + title + ' | ' + ( board === DRAG_BOARD ? fmtDrag : fmtTime )( secs );
	track( 'dare', board );
	if ( navigator.share && isTouch ) { navigator.share( { title: 'Tallinn Racing', text, url } ).catch( () => {} ); return; }
	( navigator.clipboard ? navigator.clipboard.writeText( text + '  ' + url ) : Promise.reject() ).then( () => toast( t( 'Väljakutse link on kopeeritud' ) ), () => toast( url ) );

}

// boards whose runs keep a ghost (circuits, their reverse laps, sprints): the board's own event with that player's ghost
function ghostBoard( board ) {

	const d = game.data; if ( ! d ) return null;
	const base = board.replace( /\.r$/, '' );
	const ti = d.tracks.findIndex( T => T.id === base ), si = d.sprints.findIndex( ( s, i ) => ( s.id || 'sprint.' + i ) === board );
	return board === DRAG_BOARD ? [ 'drag', 0 ] : ti >= 0 ? [ 'circuit', ti ] : si >= 0 ? [ 'sprint', si ] : null;

}
function raceGhostOn( board, u ) { const e = ghostBoard( board ); if ( ! e ) return; game.pickGhostOf( board, u ); openEvent( e[ 0 ], e[ 1 ] ); toast( t( 'Kummitus' ) + ': ' + u ); }
let lbAid = 'all';

function openDare() {

	const q = new URLSearchParams( location.search ).get( 'ghost' ), d = game.data;
	if ( ! q || ! d ) return;
	history.replaceState( null, '', location.pathname );
	const k = q.lastIndexOf( '~' ), board = q.slice( 0, k ), u = q.slice( k + 1 );
	if ( k < 1 || ! u || u.length > 20 || board.length > 40 ) return;
	const base = board.replace( /\.r$/, '' );
	const ti = d.tracks.findIndex( T => T.id === base ), si = d.sprints.findIndex( ( s, i ) => ( s.id || 'sprint.' + i ) === board );
	if ( ti < 0 && si < 0 && board !== DRAG_BOARD ) return;
	game.pickGhostOf( board, u );
	track( 'dare-open', board );
	openEvent( ...ghostBoard( board ) );
	toast( t( 'Väljakutse' ) + ': ' + u );

}

// paint: a colour index or an own hex (the colour the time was driven in); the body panels take it, the rest stays ghost blue
// red lights and signs that forbid the way (Martin, 26 Dec 2026): src/road-rules.js says what was driven past, here is what it costs
const roadRules = new RoadRules( {
	light: ( c, waited ) => { achEv( c === 'red' ? 'redlight' : c === 'amber' ? 'amberlight' : 'greenlight', { waited } ); if ( c === 'red' ) offence( 'red', 'PUNANE TULI' ); else if ( c === 'amber' ) xpNote( 'Foor oli ju roosa' ); },
	ban: kind => { achEv( 'noentry' ); offence( 'ban', kind ? 'SÕIDUKEELD' : 'SISSESÕIDU KEELD' ); },
} );
function offence( kind, title ) {

	const r = boonus.offence( kind, bkNeutral(), bkDist ); if ( ! r ) return;
	game.pop( t( title ), 'bad', 3, `${t( 'Kindlustusmakse tõuseb' )}: ${eur1( r[ 0 ] )} → ${eur1( r[ 1 ] )} €` );
	track( 'offence', kind );

}
for ( const [ f, set ] of [ [ '/signals/gates.json', d => roadRules.setLights( d.gates ) ], [ '/roadbans.json', d => roadRules.setBans( d.bans ) ] ] ) fetch( f ).then( r => r.ok ? r.json() : null ).then( d => { if ( d ) set( d ); } ).catch( () => {} );
const rrPoles = []; let rrT = 0;
function rulesTick( dt ) {

	const p = vehicle.pos; rrT -= dt;
	if ( rrT <= 0 ) { rrT = 0.4; rrPoles.length = 0; for ( const c of roads.chunks.values() ) if ( c.signals ) for ( const q of c.signals ) if ( ! q.head && ! q.fallen && Math.abs( q.x - p.x ) < 50 && Math.abs( q.z - p.z ) < 50 ) rrPoles.push( q ); } // the map's plain lights
	roadRules.update( { dt, x: p.x, z: p.z, vx: vehicle.vel.x, vz: vehicle.vel.z, now: Date.now(), off: bkNeutral(), poles: rrPoles, clock: roads.t, pass: kind => kind === 1 && career.onOrder || ! raceway.banNear( p.x, p.z ) } ); // (a courier may drive past "no vehicles", as the navigator leads him)

}

function makeGhostCar( id, paint ) {

	const key = id + '|' + ( paint === undefined || paint === null ? '' : paint );
	if ( ghostCars.has( key ) ) return ghostCars.get( key );
	if ( ! specOf( id ) ) return null;
	// not loaded yet: the box stands in, the car takes over when its model is in
	if ( ! hasCarModel( id ) ) { carModel( id ).then( ok => { if ( ok && game.ghostCarId === key ) { game.ghostCarId = null; game.ghostAs( id, paint ); } } ); return null; }
	const c = buildCar( id, 0 ), root = c.root;
	// which materials are the paint: give them a colour nothing else has and look
	let tint = null;
	if ( paint !== undefined && paint !== null && ! carFixed( id ) ) {

		c.setHex( '#ff00fe' );
		tint = new THREE.Color( typeof paint === 'string' ? paint : c.colors[ paint % c.colors.length ] ).lerp( new THREE.Color( 0xffffff ), 0.2 );

	}

	const mats = new Map(), isPaint = m => tint && m.color && m.color.getHexString() === 'ff00fe';
	root.traverse( o => {

		if ( ! o.isMesh ) return;
		o.castShadow = o.receiveShadow = false; o.renderOrder = 9; o.userData.sh = 1;
		const ghostOf = m => { if ( ! mats.has( m ) ) mats.set( m, isPaint( m ) ? new THREE.MeshBasicMaterial( { color: tint, transparent: true, opacity: 0.46, depthWrite: false } ) : new THREE.MeshBasicMaterial( { color: 0xbfe3ff, transparent: true, opacity: 0.36, depthWrite: false } ) ); return mats.get( m ); };
		o.material = Array.isArray( o.material ) ? o.material.map( ghostOf ) : ghostOf( o.material );

	} );
	ghostCars.set( key, root );
	return root;

}

// ---------- the two scales (Martin, 25 Dec 2026: +XP and the insurance hits had no context) ----------
// A scale moves in two steps, so the eye sees how much: up = the white part jumps ahead and the fill follows, down = the fill
// drops at once and the white part shrinks after it. from, to: 0..1. Runs on the compositor's clock, nothing per frame.
function meterMove( el, from, to, color ) {

	const g = el.querySelector( '.ghost' ), f = el.querySelector( '.fill' ), up = to >= from, w = k => ( Math.max( 0, Math.min( 1, k ) ) * 100 ).toFixed( 1 ) + '%';
	for ( const e of [ g, f ] ) { e.style.transition = 'none'; e.style.width = w( from ); }
	if ( color ) f.style.background = color;
	void el.offsetWidth;
	( up ? g : f ).style.transition = 'width .15s ease-out'; ( up ? f : g ).style.transition = 'width .7s cubic-bezier(.2,.8,.2,1) .35s';
	g.style.width = f.style.width = w( to );

}
const fdT = {};
function fdOn( id, ms ) { const e = $( id ); e.classList.add( 'on' ); feedTop(); clearTimeout( fdT[ id ] ); fdT[ id ] = setTimeout( () => { e.classList.remove( 'on' ); feedTop(); }, ms ); }
function xpShow( n ) { // the level's bar with what was just earned

	const el = $( 'fd-xp' ), a = xpFor( xp.level ), need = xpFor( xp.level + 1 ) - a, top = xp.level >= MAX_LEVEL;
	el.querySelector( 'b' ).textContent = `${t( 'Level' )} ${xp.level}`;
	el.querySelector( 'em' ).textContent = top ? xp.total.toLocaleString( 'et-EE' ) + ' XP' : `${( xp.total - a ).toLocaleString( 'et-EE' )} / ${need.toLocaleString( 'et-EE' )} XP`;
	meterMove( el, top ? 1 : ( xp.total - n - a ) / need, levelFrac( xp.total ) ); // past a level: the new level's bar fills from empty
	fdOn( 'fd-xp', 3400 );

}
// The insurance scale (Martin, 26 Dec 2026: an empty red bar told him nothing): red, amber and green are always there and a needle moves between them, where it came from is lit for a moment.
function needleMove( el, from, to ) {

	const s = el.querySelector( '.bkscale' ), i = s.firstElementChild, n = s.lastElementChild, a = needleAt( from ) * 100, b = needleAt( to ) * 100, w = k => k.toFixed( 1 ) + '%';
	n.style.transition = i.style.transition = 'none'; n.style.left = w( a ); i.style.left = w( Math.min( a, b ) ); i.style.width = w( Math.abs( b - a ) ); i.style.opacity = 1;
	void s.offsetWidth;
	n.style.transition = 'left .7s cubic-bezier(.2,.8,.2,1)'; i.style.transition = 'opacity .8s ease-out .9s'; n.style.left = w( b ); i.style.opacity = 0;

}
const eur1 = v => v.toFixed( 1 ).replace( '.', getLang() === 'en' ? '.' : ',' );
const bkEur = () => `${Math.round( boonus.premium() )} € / ${t( 'kuu' )}`;
function bkShow( from, to ) {

	const el = $( 'fd-bk' );
	el.querySelector( '.nm' ).textContent = t( 'Kindlustus' ); el.querySelector( 'em' ).textContent = bkEur();
	needleMove( el, from, to );
	fdOn( 'fd-bk', 3000 );

}
let bkWas = - 1, bkEl = '', bkGlowT = 0, bkDrainT = 0;
function bkPaint() { // every frame while driving; writes only when the scale has moved half a step

	const v = boonus.level, off = bkNeutral(), now = performance.now(), chip = $( 'bkchip' ), txt = bkEur() + t( 'Kindlustus' );
	if ( Math.abs( v - bkWas ) >= 0.5 || txt !== bkEl ) {

		if ( bkWas >= 0 ) bkGlowT = now + 2500;
		needleMove( chip, bkWas < 0 ? v : bkWas, v );
		$( 'bk-eur' ).textContent = bkEur(); $( 'bk-name' ).textContent = t( 'Kindlustus' ); $( 'bk-lo' ).textContent = t( 'kallis' ); $( 'bk-hi' ).textContent = t( 'odav' );
		bkWas = v; bkEl = txt;

	}
	if ( boonus.drain && ! boonus.speeding && now > bkDrainT ) { bkDrainT = now + 500; if ( bkShown >= 0 ) bkShow( bkShown, v ); bkShown = v; } else if ( ! boonus.drain || boonus.speeding ) bkShown = - 1; // (speeding goes on for long: the chip's red frame and needle say it, one line when it ends)
	const cls = off ? 'off' : boonus.drain ? 'bad' : now < bkGlowT ? 'on' : '';
	if ( chip.className !== cls ) chip.className = cls;

}
let bkShown = - 1; // the scale at the last look while the wrong side drains it
const xpFloats = [];
let xpChipT = 0, xpLvT = 0;
let ulWait = 0; // the car notice waits until the badge bar or the level-up has had its turn
function xpChanged() {

	const f = levelFrac( xp.total );
	for ( const [ lv, bar, tot ] of [ [ 'xp-lv', 'xp-fill', 'xp-tot' ], [ 'ux-lv', 'ux-fill', null ] ] ) {

		$( lv ).textContent = xp.level; $( bar ).style.width = ( f * 100 ).toFixed( 1 ) + '%';
		if ( tot ) $( tot ).textContent = xp.level >= MAX_LEVEL ? xp.total.toLocaleString( 'et-EE' ) + ' XP' : `${( xp.total - xpFor( xp.level ) ).toLocaleString( 'et-EE' )} / ${( xpFor( xp.level + 1 ) - xpFor( xp.level ) ).toLocaleString( 'et-EE' )} XP`;

	}

	paintPlayer();

}

// a gain: "+150 XP | Ring läbitud" above the chip (the kilometre ticks only move the bar)
function xpGain( n, label ) {

	const chip = $( 'xpchip' );
	chip.classList.add( 'on' ); clearTimeout( xpChipT ); xpChipT = setTimeout( () => chip.classList.remove( 'on' ), 3500 );
	if ( ! label ) return;
	xpShow( n );
	const box = $( 'xpfeed' ), e = document.createElement( 'div' );
	e.innerHTML = '<b></b><span></span>'; e.firstChild.textContent = '+' + n + ' XP'; e.lastChild.textContent = t( label );
	box.prepend( e ); xpFloats.push( e );
	while ( box.children.length > 3 ) box.lastChild.remove();
	feedTop();
	setTimeout( () => { e.classList.add( 'out' ); setTimeout( () => e.remove(), 600 ); }, 2600 );

}

// a Boonusklass penalty in the same feed, in red: "−3 % POST" (of the whole scale); n = 0 for the wrong side / the pavement (only the label)
function xpPenalty( n, label ) { // n: what it puts on the monthly premium, euros

	const box = $( 'xpfeed' ), e = document.createElement( 'div' );
	e.className = 'neg'; e.innerHTML = '<b class="neg"></b><span></span>'; e.firstChild.textContent = n >= 0.05 ? '+' + eur1( n ) + ' €' : '!'; e.lastChild.textContent = t( label );
	box.prepend( e ); xpFloats.push( e );
	while ( box.children.length > 3 ) box.lastChild.remove();
	feedTop();
	setTimeout( () => { e.classList.add( 'out' ); setTimeout( () => e.remove(), 600 ); }, 2200 );

}

function xpNote( text ) { // a line in the feed that costs and gives nothing

	const box = $( 'xpfeed' ), e = document.createElement( 'div' );
	e.innerHTML = '<span></span>'; e.firstChild.textContent = t( text ); box.prepend( e ); xpFloats.push( e );
	while ( box.children.length > 3 ) box.lastChild.remove();
	feedTop();
	setTimeout( () => { e.classList.add( 'out' ); setTimeout( () => e.remove(), 600 ); }, 2200 );

}

function xpLevelUp( L ) {

	track( 'level', String( L ) );
	const el = $( 'lvlup' ), ttl = titleAt( L ), car = XP_UNLOCKS.find( u => u.lv === L && specOf( u.id ) );
	$( 'lu-n' ).textContent = L;
	$( 'lu-sub' ).textContent = [ ttl ? t( 'Uus tiitel' ) + ': ' + t( ttl ) : '', car ? t( 'Uus auto' ) + ': ' + specOf( car.id ).name : '' ].filter( Boolean ).join( ' | ' ) || t( titleOf( L ) );
	el.classList.toggle( 'mini', !! game.run ); el.style.top = game.run ? hudSlot() + 'px' : '';
	el.classList.add( 'on' ); clearTimeout( xpLvT ); xpLvT = setTimeout( () => el.classList.remove( 'on' ), 4200 );
	ulWait = performance.now() + 4500;
	audio.bov && audio.bov( 1 );
	checkUnlocks(); refreshUI();

}

// what this device earned goes up every two minutes and when the tab is hidden; the answer is every device's total
let xpBusy = false;
async function xpSync() {

	if ( ! account.user || xpBusy ) return;
	await resetReady;
	xpBusy = true;
	try { const n = xp.pending(), r = await account.xp( n ); if ( r && Number.isFinite( r.total ) ) xp.synced( r.total, r.added ); } finally { xpBusy = false; }

}

setInterval( xpSync, 120000 );
addEventListener( 'visibilitychange', () => { if ( document.visibilityState === 'hidden' ) { xpSync(); rumbleStop(); } } );
xpChanged();

// ---------- Tallinn badges: the bar after a claim, the unlock card, hints on the minimap and the big map ----------
let tbT = 0;
const shownUnlocks = new Set( store.get( 'unlocksShown', [] ) );
const pendingUnlocks = [];
function badgeBar( T ) {

	const n = T ? townCount( tokenSet(), T ) : tokensFound(), all = T ? T.n : tokensAll(), el = $( 'tlnbar' );
	$( 'tb-h' ).textContent = t( T ? T.title : 'Tallinna märgid' );
	for ( const sp of el.querySelectorAll( '.trk span' ) ) sp.hidden = ( townOfCar( sp.dataset.c ) || null ) !== ( T || null );
	$( 'tb-n' ).textContent = `${n} / ${all}`;
	$( 'tb-fill' ).style.width = Math.min( 100, n / all * 100 ) + '%';
	for ( const sp of el.querySelectorAll( '.trk span' ) ) {

		const need = T ? T.n : needFor( sp.dataset.c, all ), got = n >= need;
		sp.style.left = need / all * 100 + '%';
		if ( got && ! sp.classList.contains( 'got' ) && n === need ) { sp.classList.add( 'pop' ); setTimeout( () => sp.classList.remove( 'pop' ), 900 ); }
		sp.classList.toggle( 'got', got );

	}

	const nx = T ? null : nextUnlock( n, all );
	$( 'tb-next' ).textContent = T ? ( n < T.n ? t( '%car: veel %n märki' ).replace( '%car', specOf( T.car ).name ).replace( '%n', T.n - n ) : t( 'Uus auto' ) + ': ' + specOf( T.car ).name ) : nx ? t( '%car: veel %n märki' ).replace( '%car', specOf( nx.id ).name ).replace( '%n', needFor( nx.id, all ) - n ) : t( 'Kõik autod on avatud!' );
	el.style.top = game.run ? hudSlot() + 'px' : '';
	el.classList.add( 'on' ); clearTimeout( tbT ); tbT = setTimeout( () => el.classList.remove( 'on' ), 4000 );
	ulWait = performance.now() + 4300;

}

// a badge was just driven through: the bar grows from the old count to the new one
function badgeClaimed( T ) {

	const f = $( 'tb-fill' ), n = T ? townCount( tokenSet(), T ) : tokensFound(), all = T ? T.n : tokensAll();
	f.style.transition = 'none'; f.style.width = Math.max( 0, ( n - 1 ) / all * 100 ) + '%'; void f.offsetWidth; f.style.transition = '';
	badgeBar( T );
	checkUnlocks();
	refreshUI();

}

// ---- The full garage for money (Martin, 13 Dec 2026): one payment opens every car at once, for the account ----
// The button sits in the garage's "Lukus" panel of a locked car. Paying needs an account, so the purchase is there on
// every device.
account.payPrice().then( p => { payPrice = p; if ( p ) refreshUI(); } );
// the account has the full garage: no flood of "new car" notices for cars that were bought, not earned
function paidSeen() {

	if ( ! account.paid ) return;
	const ids = CAR_SPECS.filter( c => ! isHidden( c.id ) ).map( c => c.id );
	try { for ( const id of ids ) shownUnlocks.add( id ); store.set( 'unlocksShown', [ ...shownUnlocks ] ); } catch { store.set( 'unlocksShown', [ ...new Set( [ ...store.get( 'unlocksShown', [] ), ...ids ] ) ] ); }
	refreshUI();

}
// v4 (prototype "Ostmine"): the garage's pay button opens a card that says what you get and the price; Stripe after it
function openBuy() {

	const locked = CAR_SPECS.filter( c => ! isHidden( c.id ) && ! carOpen( c.id ) );
	$( 'buy-h' ).textContent = t( 'Ava kõik %n autot' ).replace( '%n', locked.length );
	const box = $( 'buy-cars' ); box.innerHTML = '';
	for ( const c of locked.slice( -3 ) ) { const i = document.createElement( 'img' ); i.src = `./cars/${c.id}.webp`; i.alt = c.name; box.append( i ); }
	$( 'buy-price' ).textContent = payPrice || '';
	$( 'buy-go' ).disabled = false;
	$( 'buy' ).classList.add( 'on' );
	focusOn( $( 'buy-go' ) );

}
const closeBuy = () => $( 'buy' ).classList.remove( 'on' );
$( 'buy-no' ).onclick = closeBuy;
$( 'buy' ).addEventListener( 'click', e => { if ( e.target === $( 'buy' ) ) closeBuy(); } );
addEventListener( 'keydown', e => { if ( ( e.key === 'Escape' || e.key === 'Backspace' ) && $( 'buy' ).classList.contains( 'on' ) && ! /INPUT|TEXTAREA/.test( document.activeElement?.tagName || '' ) ) { e.stopImmediatePropagation(); e.preventDefault(); closeBuy(); } }, true );
$( 'buy-go' ).onclick = async () => {

	if ( ! account.user ) { closeBuy(); openSignAsk( 'ask' ); return; }
	const b = $( 'buy-go' );
	b.disabled = true;
	track( 'pay', 'start', viewId() );
	const r = await account.pay();
	if ( r === 'paid' ) { closeBuy(); paidSeen(); toast( t( 'Kõik autod on avatud' ) ); }
	else if ( ! r ) toast( t( 'Makset ei saanud alustada. Proovi uuesti.' ) );
	if ( r !== true ) b.disabled = false;   // true = the page is leaving for Stripe

};
$( 'gl-pay' ).onclick = () => openBuy();
// back from Stripe (/?paid=1): the webhook may land a moment after the player, so ask a few times
if ( new URLSearchParams( location.search ).get( 'paid' ) ) {

	history.replaceState( null, '', location.pathname + location.hash );
	( async () => {

		for ( let i = 0; i < 10 && account.user && ! account.paid; i ++ ) { if ( i ) await new Promise( r => setTimeout( r, 2000 ) ); await account.me(); }
		if ( account.paid ) { paidSeen(); track( 'pay', 'done' ); showView( 'garage' ); toast( t( 'Aitäh! Kõik autod on avatud.' ) ); }
		else toast( t( 'Makse on töötlemisel. Autod avanevad mõne minuti pärast.' ) );

	} )();

}

// every car the badge count has opened gets its card once (also for badges found earlier or on another device)
let shownParts = null, firstParts = false;
function checkUnlocks() {

	for ( const u of [ ...UNLOCKS, ...XP_UNLOCKS, ...[ ...SECRET_CARS, ...Object.keys( POLT_CARS ), ...Object.keys( RESCUE_CARS ), ...TOWNS.map( T => T.car ), ...STREAK_MILES.map( m => m.car ).filter( Boolean ) ].map( id => ( { id } ) ) ] ) if ( specOf( u.id ) && carOpen( u.id ) && ! shownUnlocks.has( u.id ) ) { shownUnlocks.add( u.id ); pendingUnlocks.push( u.id ); track( 'unlock', u.id, String( u.lv ? xp.level : tokensFound() ) ); }
	// a wheel that opened (tuning.js): one line at the top. What is open the first time this runs is not news.
	// (a save from before the aero and engine parts knows none of them: what is open then is not news either)
	if ( ! shownParts ) { shownParts = new Set( store.get( 'partsShown', null ) || WHEEL_ORDER.filter( wheelIsOpen ) ); firstParts = ! [ ...AERO.map( a => a.id ), ...ENGINE_IDS, 'duck' ].some( id => shownParts.has( id ) ); }
	for ( const id of WHEEL_ORDER ) if ( wheelIsOpen( id ) && ! shownParts.has( id ) ) { shownParts.add( id ); track( 'unlock', 'wheel', id ); if ( ! TUNE_ALL ) toast( t( 'Uus velg garaažis: %n' ).replace( '%n', WHEEL_DATA[ id ].name ), 3500 ); }
	for ( const a of AERO ) if ( aeroIsOpen( a.id ) && ! shownParts.has( a.id ) ) { shownParts.add( a.id ); track( 'unlock', 'aero', a.id ); if ( ! TUNE_ALL && ! firstParts ) toast( t( 'Uus aerojupp garaažis: %n' ).replace( '%n', aeroName( a.id ) ), 3500 ); }
	const firstEng = ! ENGINE_IDS.some( id => shownParts.has( id ) ); // a save from before the engine parts: what is open then is told in one line
	const newEng = ENGINE_IDS.filter( id => engineIsOpen( id ) && ! shownParts.has( id ) ), tellEng = ! TUNE_ALL && ! firstParts;
	for ( const id of newEng ) { shownParts.add( id ); track( 'unlock', 'engine', id ); if ( tellEng && ( ! firstEng || newEng.length === 1 ) ) toast( t( 'Uus mootorijupp garaažis: %n' ).replace( '%n', partName( id ) ), 3500 ); }
	if ( firstEng && newEng.length > 1 && tellEng ) toast( t( 'Garaažis on nüüd mootorijupid. Sul on avatud %n.' ).replace( '%n', newEng.length ), 4500 );
	firstParts = false;
	store.set( 'partsShown', [ ...shownParts ] );
	store.set( 'unlocksShown', [ ...shownUnlocks ] );

}

// A newly opened car is told by a small notice at the top of the screen, never by a card over the road and never by a pause:
// the drive goes on. In free roam the notice carries the action ("Proovi kohe": D-pad down, Enter, a tap) for 8 s. In a race
// (game.run) it only tells, once, for 5 s: swapping the car there would spoil the run. The offer comes when the race is over.
let ulId = null, ulT = 0, ulAct = false;
const ulTold = new Set();
const DPAD_DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M10 15h4v6h-4z" fill="currentColor"/></svg>';
// the free row at the top: under the race timer when it shows, else at the top edge (clear of the street plate and the minimap)
function hudSlot() {

	if ( phoneHud ) return phoneHud.slot(); // a touch screen: under the cards that show (src/phone-hud.js)
	const r = $( 'mode' ).getBoundingClientRect(), under = r.height ? Math.round( r.bottom + 8 ) : 0;
	return under || ( innerWidth < 1300 ? 54 : 12 );

}

function showUnlock( id, act ) {

	const el = $( 'unlock' ), key = $( 'ul-key' );
	ulId = id; ulAct = act; ulT = act ? 8 : 5;
	el.classList.remove( 'album' ); $( 'ul-img' ).src = `/cars/${id}.webp`;
	el.querySelector( 'small' ).textContent = t( 'Uus auto avatud' ); $( 'ul-sub' ).textContent = t( 'Ootab garaažis' );
	$( 'ul-name' ).textContent = specOf( id ).name;
	key.classList.toggle( 'pad', padSeen );
	if ( padSeen ) key.innerHTML = DPAD_DOWN; else key.textContent = isTouch ? '' : 'Enter';
	el.style.top = hudSlot() + 'px';
	el.style.setProperty( '--ul-t', ulT + 's' );
	el.classList.toggle( 'act', act ); el.classList.toggle( 'xp', !! levelFor( id ) );
	el.classList.remove( 'on' ); void el.offsetWidth; el.classList.add( 'on' );
	document.body.classList.add( 'ul-on' );
	audio.bov && audio.bov( 1 );
	if ( act ) setTimeout( () => career.askAccount( 'car' ), 8500 ); // after the notice: a new car is a moment to save progress

}

// ---------- the zoo's children's train (src/zootrain.js) ----------
// beside it a notice offers the driver's seat; while riding the same row tells the speed and how to get off
let zooShown = false, zooT = 0;
function zooAct() { if ( zooTrain.riding ) { zooTrain.stop(); toast( t( 'Tagasi autosse' ) ); } else if ( zooTrain.near && zooShown ) { zooTrain.audio = audio; const q = zooTrain.aside( vehicle.pos.x, vehicle.pos.z ); if ( q ) vehicle.place( q[ 0 ], q[ 1 ], vehicle.yaw, vehicle.pos.y + 0.6 ); zooTrain.start(); track( 'zootrain', 'ride', 1 ); } zooT = 0; }
$( 'zp-go' ).onclick = zooAct;
addEventListener( 'keydown', e => { if ( zooShown && ( e.code === 'Enter' || e.code === 'NumpadEnter' ) && ! inMenu && ! paused && ! mapOpen && ! photo ) { e.preventDefault(); e.stopImmediatePropagation(); zooAct(); } }, true );
function zooTick( dt ) {

	const free = started && ! inMenu && ! spawning && ! paused && ! mapOpen && ! photo && ! game.run && ! game.cine && ! game.hold && ! bench.on && ! wash.busy && ! wash.gun && ! drone.on;
	if ( zooTrain.riding && ( inMenu || spawning || game.run || bench.on ) ) zooTrain.stop();
	zooTrain.audio = audio; washRaw.gas = washRaw.throttle; washRaw.brk = washRaw.brake; washRaw.hand = washRaw.handbrake;
	zooTrain.update( dt, vehicle.pos.x, vehicle.pos.z, vehicle.speed, free, washRaw );
	const on = free && ( zooTrain.riding || zooTrain.near );
	if ( on !== zooShown ) { zooShown = on; zooT = 0; $( 'zprompt' ).classList.toggle( 'on', on ); document.body.classList.toggle( 'zoo-on', on ); }
	if ( ! on || ( zooT -= dt ) > 0 ) return;
	zooT = 0.25;
	const r = zooTrain.riding, k = $( 'zp-k' ), key = padSeen ? DPAD_DOWN : isTouch ? '' : 'Enter';
	$( 'zp-t' ).textContent = t( 'Loomaaia rong' );
	$( 'zp-d' ).textContent = r ? `${ Math.round( zooTrain.v * 3.6 ) } km/h, ${ t( 'Ring' ).toLowerCase() } ${ zooTrain.laps + 1 }` : t( 'Gaas ja pidur juhivad rongi, signaal vilistab' );
	$( 'zp-s' ).textContent = r ? t( 'Tule maha' ) : t( 'Sõida rongiga' );
	if ( k.dataset.k !== key ) { k.dataset.k = key; if ( padSeen ) k.innerHTML = key; else k.textContent = key; }
	$( 'zprompt' ).style.top = hudSlot() + 'px';

}

// the same card for the album (Martin, 23 Dec 2026): the first time at the concert at Lauluväljak
let albumWait = false;
function showAlbum() {

	const el = $( 'unlock' );
	albumWait = false; store.set( 'gigCard', 1 );
	ulId = 'album'; ulAct = false; ulT = 10;
	$( 'ul-img' ).src = './music/art/pillerkaar-1.jpg';
	el.querySelector( 'small' ).textContent = t( 'Uus album avatud' ); $( 'ul-name' ).textContent = 'Lil Pilla Palla: Pillerkaar';
	$( 'ul-sub' ).textContent = t( '10 lugu on nüüd alati sinu pleieris' );
	el.style.top = hudSlot() + 'px'; el.style.setProperty( '--ul-t', ulT + 's' );
	el.classList.remove( 'act', 'xp', 'on' ); el.classList.add( 'album' ); void el.offsetWidth; el.classList.add( 'on' );
	document.body.classList.add( 'ul-on' );
	audio.bov && audio.bov( 1 );

}

function closeUnlock() { ulId = null; ulAct = false; $( 'unlock' ).classList.remove( 'on' ); document.body.classList.remove( 'ul-on' ); }
// "Try it now": the new car takes over right where you are, the drive goes on. Never in a race
function tryUnlock() { const id = ulId; if ( ! ulAct || game.run ) return; closeUnlock(); if ( id && carOpen( id ) ) { selectCar( id ); toast( specOf( id ).name ); } }
$( 'ul-try' ).onclick = tryUnlock;
addEventListener( 'keydown', e => { if ( ulId && ulAct && e.code === 'Enter' && ! inMenu && ! paused ) { e.preventDefault(); e.stopImmediatePropagation(); tryUnlock(); } else if ( e.code === 'Enter' && ! inMenu && ! paused && ! photo && career.hasOffer() ) { e.preventDefault(); e.stopImmediatePropagation(); career.act(); } }, true );
function updateBadges( dt ) {

	if ( ulId ) {

		ulT -= dt;
		// the row keeps to its place under whatever stands at the top now (8 Dec 2026: on an upright phone a street record
		// panel that opened after the notice lay half under it)
		const top = hudSlot() + 'px', el = $( 'unlock' ); if ( el.style.top !== top ) el.style.top = top;
		if ( ulT <= 0 || inMenu || paused || mapOpen || ( ulAct && game.run ) ) closeUnlock();
		return;

	}
	if ( albumWait && ! $( 'achn' ).classList.contains( 'on' ) && started && ! inMenu && ! paused && ! spawning && ! mapOpen && ! game.cine && ! game.run && performance.now() >= ulWait ) { showAlbum(); return; }
	if ( ! pendingUnlocks.length || ! started || inMenu || paused || spawning || mapOpen || game.cine || performance.now() < ulWait ) return;
	if ( game.run ) { const id = pendingUnlocks.find( i => ! ulTold.has( i ) ); if ( id ) { ulTold.add( id ); showUnlock( id, false ); } }
	else showUnlock( pendingUnlocks.shift(), true );

}

checkUnlocks();

// badges still to find within r metres of a point (L-EST), for the minimap
function nearBadges( E, N, r ) {

	const d = game.data, out = [];
	if ( ! d || ! d.tokens ) return out;
	d.tokens.forEach( ( q, i ) => { if ( game.found.tokens.has( i ) ) return; const p = worldToEN( q[ 0 ], q[ 1 ] ); if ( Math.hypot( p.E - E, p.N - N ) < r ) { const T = townOfToken( i ); if ( T ) p.col = T.col, p.col2 = T.col2; out.push( p ); } } );
	return out;

}

// fuel stations within r metres of a point (L-EST), for the minimap and the big map: { E, N, done }
function fuelMarks( E, N, r ) {

	const out = [];
	for ( const q of STATIONS ) { const p = worldToEN( q.x, q.z ); if ( Math.hypot( p.E - E, p.N - N ) < r ) out.push( { E: p.E, N: p.N, done: game.found.fuel.has( q.k ), name: q.chain } ); }
	return out;

}

// the concert at Lauluväljak for the minimap and the big map
const GIGS = [ [ GIG, 'Lil Pilla Palla: Pillerkaar', 'Tallinna lauluväljak' ], [ KIIK, 'Lil Pilla Palla: Kiik', 'Vabaõhumuuseumi kiigeplats' ] ];
function gigMarks( E, N, r ) { return GIGS.map( ( [ g, name, sub ] ) => ( { ...worldToEN( g.x, g.z ), done: false, name, sub } ) ).filter( p => Math.hypot( p.E - E, p.N - N ) < r ); }
// the first time at the stage: the album goes into the player's own list
function gigArrive() {

	track( 'gig', 'arrive', concert.now.song ? concert.now.song.f.replace( /\.\w+$/, '' ) : '' );
	if ( concert.now.song && concert.now.on ) showNowPlaying( concert.now.song.f, t( 'Laval praegu' ) );
	if ( ! store.get( 'gigCard', 0 ) ) albumWait = true; // the card comes as soon as nothing else stands there (updateBadges)
	if ( store.get( 'gig1', 0 ) ) return;
	store.set( 'gig1', 1 );
	for ( const f of ALBUM ) if ( ! MUSIC.includes( f ) ) MUSIC.push( f );
	audio.queue = [];
	for ( const el of document.querySelectorAll( '[data-mp] .rows' ) ) el.innerHTML = ''; // the list is written again with the album in it
	updateMiniPlayer();

}

// car washes for the minimap and the big map: { E, N, done }
function washMarks( E, N, r ) {

	const out = [];
	for ( const q of WASHES ) { const p = worldToEN( q.x, q.z ); if ( Math.hypot( p.E - E, p.N - N ) < r ) out.push( { E: p.E, N: p.N, done: game.found.wash.has( q.k ), name: q.n, sub: WASH_KIND[ q.t ] } ); }
	return out;

}

// speed cameras for the minimap and the big map: grey once you have been caught there, with your best speed
function camMarks( E, N, r ) {

	const out = [];
	( game.data && game.data.cams || [] ).forEach( ( c, i ) => { if ( c[ 4 ] ) return; const p = worldToEN( c[ 0 ], c[ 1 ] ), b = game.camBest[ i ]; if ( Math.hypot( p.E - E, p.N - N ) < r ) out.push( { E: p.E, N: p.N, done: !! b, name: c[ 2 ] || '', sub: [ c[ 3 ] ? t( 'piirang' ) + ' ' + c[ 3 ] + ' km/h' : '', b ? t( 'rekord' ) + ' ' + b + ' km/h' : '' ].filter( Boolean ).join( ' | ' ) } ); } );
	return out;

}

// EV chargers for the minimap and the big map: { E, N, done }
function chargeMarks( E, N, r ) {

	const out = [];
	for ( const q of CHARGERS ) { const p = worldToEN( q.x, q.z ); if ( Math.hypot( p.E - E, p.N - N ) < r ) out.push( { E: p.E, N: p.N, done: game.found.charge.has( q.k ), name: q.brand, sub: q.kw + ' kW' } ); }
	return out;

}

// the fuel gauge: how full, and when the tank is low the way to the nearest station (distance, an arrow turned towards it)
setInterval( () => {

	const ev = game.ev, plug = game.charging, chip = $( 'fuelchip' ), low = game.tank <= 0.15 && ! plug;
	// an electric car: the battery in per cent, green while it charges
	if ( chip._ev !== ev ) { chip._ev = ev; chip.classList.toggle( 'ev', ev ); $( 'fuel-name' ).textContent = t( ev ? 'Aku' : 'Kütus' ); }
	chip.classList.toggle( 'plug', !! plug );
	if ( ev ) $( 'fuel-pct' ).textContent = ( plug ? plug.kw + ' kW ' : '' ) + Math.ceil( game.tank * 100 ) + ' %';
	$( 'fuel-fill' ).style.width = ( game.tank * 100 ).toFixed( 1 ) + '%';
	chip.classList.toggle( 'low', low );
	if ( ! low ) return;
	const n = ( ev ? nearestCharger : nearestStation )( vehicle.pos.x, vehicle.pos.z );
	if ( ! n.s ) return;
	$( 'fuel-tip' ).textContent = n.d < 1000 ? Math.round( n.d / 10 ) * 10 + ' m' : ( n.d / 1000 ).toFixed( 1 ).replace( '.', ',' ) + ' km';
	// forward is ( sin yaw, cos yaw ), +x is the car's left: a station to the left turns the arrow anticlockwise
	const rel = Math.atan2( n.s.x - vehicle.pos.x, n.s.z - vehicle.pos.z ) - vehicle.yaw;
	$( 'fuel-arrow' ).style.transform = `rotate(${( - rel * 180 / Math.PI ).toFixed( 0 )}deg)`;

}, 300 );

// the full-tank boost on the XP chip: what is left of it, once a second
setInterval( () => {

	const a = xp.boostLeft(), b = xp.shineLeft(), left = Math.max( a, b ), chip = $( 'xpchip' ); // a full tank and a clean car: a quarter more each
	chip.classList.toggle( 'boost', left > 0 );
	if ( left > 0 ) $( 'xp-boost' ).textContent = `+${Math.round( ( a > 0 ? 25 : 0 ) + ( b > 0 ? 25 * ( xp.shineK || 1 ) : 0 ) )} % ${Math.floor( left / 60 )}:${String( Math.floor( left % 60 ) ).padStart( 2, '0' )}`;

}, 1000 );

// badges still to find in each district, for the big map
const DIST_EN = DISTRICTS.map( q => ( { name: q.name, ...toLest( q.lat, q.lon ) } ) );
function districtBadges() {

	const d = game.data;
	if ( ! d || ! d.tokens ) return [];
	const c = DIST_EN.map( q => ( { name: q.name, E: q.E, N: q.N, left: 0, all: 0 } ) );
	d.tokens.forEach( ( q, i ) => {

		const p = worldToEN( q[ 0 ], q[ 1 ] );
		let best = c[ 0 ], bd = Infinity;
		for ( const x of c ) { const dd = Math.hypot( x.E - p.E, x.N - p.N ); if ( dd < bd ) { bd = dd; best = x; } }
		best.all ++; if ( ! game.found.tokens.has( i ) ) best.left ++;

	} );
	return c.filter( x => x.all );

}

// The minimap is drawn north-up onto an oversized canvas only when the car has moved far enough or new tiles
// arrived; every frame just shifts and rotates that canvas with a CSS transform (compositor only, no repaint).
const miniCar = $( 'minicar' );
let miniE = 0, miniN = 0, miniGen = - 1, miniDrawT = 0, miniFW = 0, miniAheadT = 0;
let miniN_el = null, miniG_el = null, miniGoalKey = '';
const miniLive = [];
let miniStampNow = '';
// event starts and viewpoints for the maps, in their kind's colours (src/kinds.js); the big map names them when zoomed in
const KIND_OF = { step: 'view', courier: 'courier' };
function mapEvents( x, z, R, named = false ) {

	const B = game.beacons, out = [];
	if ( ! B ) return out;
	for ( const e of [ ...B.views, ...B.events ] ) {

		if ( Math.abs( e.x - x ) > R || Math.abs( e.z - z ) > R ) continue;
		const p = worldToEN( e.x, e.z ), done = e.kind === 'view' && e.done;
		out.push( { E: p.E, N: p.N, kind: e.kind, col: kindCol( e.kind, done ), r: e.kind === 'view' ? 6 : 7, label: named ? e.name : null, done, ids: e.ids, act: e.act } );

	}

	return out;

}

// ---------- navigation (src/nav.js, .claude/rules/nav.md; Martin, 19 Dec 2026) ----------
// The route by the real traffic rules to the mission (Polt, an onboarding step) or to a place picked on the big map; a street
// record shows its own street. Only a line on the minimap and the big map and one turn card at the top: nothing on the streets.
const nav = new Nav();
career.c.nav = nav; // Polt: the time limit and the pay by the route's length
const NAV_CAR = { x: 0, z: 0, yaw: 0, speed: 0 };
let navCardT = 0, navCardKey = '', navLineT = 0, navLine = null, navLineVer = - 1;
function navMission() {

	if ( game.run && game.run.type === 'rescue' ) return rescue.target(); // a callout: the street line leads there
	if ( game.run ) return null; // circuits, sprints, gymkhana, drift: their own gates and lines lead the way
	const M = career.missionTarget();
	if ( ! M || career.street && career.street.shown ) return null;
	return { x: M.x, z: M.z, kind: M.kind };

}

// a street record under way: the street ahead of the car, in the order it is driven
function navStreet() {

	const R = career.street;
	if ( ! R || ! R.shown || game.run ) return null;
	const P = R.s.P, n = P.length / 2, out = [];
	let bi = 0, bd = Infinity;
	for ( let k = 0; k < n; k ++ ) { const d = Math.hypot( P[ k * 2 ] - vehicle.pos.x, P[ k * 2 + 1 ] - vehicle.pos.z ); if ( d < bd ) { bd = d; bi = k; } }
	out.push( vehicle.pos.x, vehicle.pos.z );
	if ( R.dir ) for ( let k = bi - 1; k >= 0; k -- ) out.push( P[ k * 2 ], P[ k * 2 + 1 ] );
	else for ( let k = bi + 1; k < n; k ++ ) out.push( P[ k * 2 ], P[ k * 2 + 1 ] );
	return out.length >= 4 ? out : null;

}

function navTick( dt ) {

	NAV_CAR.x = vehicle.pos.x; NAV_CAR.z = vehicle.pos.z; NAV_CAR.yaw = vehicle.yaw; NAV_CAR.speed = vehicle.speed || 0;
	const playing = ! paused && ! inMenu;
	nav.update( playing ? dt : 0, NAV_CAR, navMission(), ( navLineT -= dt ) <= 0 ? ( navLineT = 0.25, navStreetLine = navStreet() ) : navStreetLine );
	if ( nav.arrived ) { const A = nav.arrived; nav.arrived = null; achEv( 'nav' ); game.pop( t( 'KOHAL' ), '', 2.5, A.label || '' ); track( 'nav', 'arrive', A.src || '' ); }
	navCard( dt );

}

let navStreetLine = null;
// the part of the line still ahead, as L-EST for the maps (rebuilt a few times a second)
function navLineEN() {

	const L = nav.ahead( NAV_CAR );
	if ( ! L ) return null;
	const out = new Array( L.length );
	for ( let k = 0; k < L.length; k += 2 ) { const p = worldToEN( L[ k ], L[ k + 1 ] ); out[ k ] = p.E; out[ k + 1 ] = p.N; }
	return out;

}

// the turn card (#navcard, top middle): the next turn's arrow, how far, onto which street; under it the way left
function navCard( dt ) {

	const el = $( 'navcard' );
	const m = ! game.run && ! game.cine && ! paused && ! mapOpen && nav.target ? nav.next() : null;
	el.classList.toggle( 'on', !! m );
	if ( ! m ) { navCardKey = ''; return; }
	if ( ( navCardT -= dt ) > 0 ) return;
	navCardT = 0.15;
	const near = m.type !== 'arrive' && m.d < 60;
	const key = m.type + '|' + m.exit + '|' + m.name;
	if ( key !== navCardKey ) { navCardKey = key; el.querySelector( '.ic' ).innerHTML = navIcon( m.type ); el.querySelector( '.tx' ).textContent = navText( m ); el.querySelector( '.st' ).textContent = m.type === 'arrive' ? ( nav.target.label || '' ) : m.name || ''; }
	el.querySelector( '.d' ).textContent = fmtNavD( m.d );
	el.querySelector( '.lf' ).textContent = m.type === 'arrive' ? '' : fmtNavD( m.left );
	el.classList.toggle( 'near', near );

}

// the big map's navigation panel (#bm-nav): pick a place on the map (a click then sets the destination instead of a trip; a
// right click always does), the nearest fuel station / charger, car wash or food place by road, or drop the destination
let navPick = false, navPanelT = 0, navBusy = false;
// On a phone the legend and this panel covered most of the map (Martin, 24 Dec 2026): both start folded every time the map
// opens, only one is open at a time, and a tap on the map folds an open one instead of making a trip. A wide screen keeps both open.
const mapSmall = () => isTouch || innerWidth <= 760;
let navOpen = true;
function mapPanels( which ) { // phone: 'lg', 'nav' or '' (both folded)

	LG.open = which === 'lg'; navOpen = which === 'nav';
	mapLegend(); navPanel();

}
function navPanel() {

	const el = $( 'bm-nav' );
	if ( ! el ) return;
	el.classList.toggle( 'has', !! nav.dest ); el.classList.toggle( 'shut', ! navOpen );
	$( 'bm-nav-h' ).setAttribute( 'aria-expanded', navOpen );
	$( 'bm-pick' ).classList.toggle( 'on', navPick );
	$( 'bm-pick' ).textContent = t( navPick ? 'Vali koht kaardil…' : 'Vali kaardilt' );
	$( 'bm-n-fuel' ).textContent = t( game.ev ? 'Lähim laadija' : 'Lähim tankla' );
	for ( const b of el.querySelectorAll( '#bm-n-fuel,#bm-n-wash,#bm-n-shop,#bm-n-food' ) ) b.classList.toggle( 'busy', navBusy );
	const m = nav.dest && nav.target && nav.target.src === 'dest' ? nav.next() : null;
	$( 'bm-nav-s' ).textContent = navBusy ? '…' : m ? fmtNavD( m.left ) : nav.dest ? ( nav.target ? t( 'ootel' ) : '…' ) : ''; // ootel: a mission leads first, the pick waits
	$( 'bm-tip' ).classList.toggle( 'warn', navPick );
	if ( navPick ) $( 'bm-tip' ).innerHTML = t( isTouch ? '<b>Puuduta kohta</b>, kuhu tahad teekonda' : '<b>Kliki kohta</b>, kuhu tahad teekonda | parem klikk töötab alati' );

}

function navPickAt( E, N ) {

	const { x, z } = enToWorld( E, N );
	if ( ! areaAt( x, z ).inside ) { mapNote( t( 'See koht on mängualast väljas. Vali koht kaardi värvilisel osal.' ) ); return; }
	const sn = streets.at( x, z );
	nav.setDest( { x, z, label: sn || t( 'Sihtkoht' ) } );
	navPick = false; navPanel();
	$( 'bm-tip' ).classList.remove( 'warn' ); $( 'bm-tip' ).innerHTML = mapTip();
	mapNote( t( 'Teekond on minikaardil. Sõida!' ) );
	track( 'nav', 'pick' );

}

async function navNearest( kind ) {

	if ( navBusy ) return;
	const p = vehicle.pos;
	const all = kind === 'fuel' ? STATIONS.map( q => ( { x: q.x, z: q.z, label: q.chain } ) ) : kind === 'charge' ? CHARGERS.map( q => ( { x: q.x, z: q.z, label: q.brand } ) )
		: kind === 'wash' ? WASHES.map( q => ( { x: q.x, z: q.z, label: q.n } ) ) : kind === 'shop' ? WORKSHOPS.map( q => ( { x: q.x - q.ux * 7, z: q.z - q.uz * 7, label: t( 'Autoremont' ) } ) ) : career.food.map( q => ( { x: q.x, z: q.z, label: q.name } ) );
	const near = all.filter( q => areaAt( q.x, q.z ).inside ).sort( ( a, b ) => Math.hypot( a.x - p.x, a.z - p.z ) - Math.hypot( b.x - p.x, b.z - p.z ) ).slice( 0, 6 );
	if ( ! near.length ) return;
	navBusy = true; if ( mapSmall() ) navOpen = false; navPanel();
	const r = await nav.nearest( { x: p.x, z: p.z, hx: Math.sin( vehicle.yaw ), hz: Math.cos( vehicle.yaw ) }, near );
	navBusy = false;
	const q = r ? near[ r.i ] : near[ 0 ];
	nav.setDest( q ); navPick = false; navPanel();
	if ( mapOpen ) { const T = worldToEN( q.x, q.z ), C = worldToEN( p.x, p.z ); big.fit( [ C.E, C.N, T.E, T.N ], 1.6 ); big.mpp = Math.max( 1.5, big.mpp ); }
	mapNote( `${q.label}${r ? ' | ' + fmtNavD( r.len ) : ''}` );
	track( 'nav', 'nearest', kind );

}

// (20 Dec 2026, Martin: the minimap stutters.) The canvas is 2.4 x the frame, so it is drawn again every 70 px of driving, not
// every 24; its centre sits on whole pixels of the map, so a new picture lies exactly over the old one; the tiles round the car
// are drawn ahead of need; a tile that comes in redraws it only when the picture was waiting for one; and it follows the
// car as drawn (`vpos`), not the physics' 120 steps a second.
// what the marks on the ground (src/beacons.js placeList) need from here: the food places, and which food places and workshops are found
game.foodList = () => career.food; game.placeFound = { food: career.found.food, shop: shopsSeen, dealer: dealersSeen };
const miniStamp = () => game.found.tokens.size + ',' + game.found.fuel.size + ',' + game.found.wash.size + ',' + game.found.charge.size + ',' + shopsSeen.size + ',' + dealersSeen.size + ',' + career.found.food.size + ',' + game.found.views.size + ',' + crates.owned.size;
function renderMinimap( dt ) {

	const { E, N } = worldToEN( vehicle.vpos.x, vehicle.vpos.z );
	miniDrawT -= dt;
	if ( ( miniAheadT -= dt ) <= 0 && miniFW ) { miniAheadT = 1; prefetchTiles( E, N, mini.mpp, isTouch ? 3 : 4 ); }
	const dx = ( E - miniE ) / mini.mpp, dy = ( miniN - N ) / mini.mpp;
	const dzNow = game.run && game.run.type === 'drift' && game.run.state !== 'done' ? game.run.Z.id : null; // the running drift session's area: its outline is the only one drawn
	const goalKey = ( career.goal ? Math.round( career.goal.x ) + ',' + Math.round( career.goal.z ) : '' ) + '|' + ( dzNow || '' ) + '|' + nav.ver + '|' + ( miniDrawT <= 0 ? miniStampNow = miniStamp() : miniStampNow );
	if ( Math.hypot( dx, dy ) > miniFW * 0.35 || ( miniDrawT <= 0 && ( ( mini.partial && miniGen !== tileGen() ) || goalKey !== miniGoalKey ) ) || miniFW === 0 ) {

		miniGoalKey = goalKey;

		miniFW = $( 'mapframe' ).offsetWidth;
		mini.mpp = 340 / Math.max( 60, Math.min( 200, miniFW ) ); // up to 200 px the frame shows the same streets; a bigger frame shows more of them
		{ const s = mini.mpp / Math.min( 2, devicePixelRatio || 1 ); mini.E = miniE = Math.round( E / s ) * s; mini.N = miniN = Math.round( N / s ) * s; } mini.zoneNow = dzNow;
		miniGen = tileGen();
		mini.tokens = nearBadges( E, N, 300 );
		mini.crates = crates.near( vehicle.pos.x, vehicle.pos.z, 250 ).map( c => worldToEN( c.x, c.z ) );
		const R = Math.max( 420, miniFW * 1.75 * mini.mpp ); // to the canvas' corners
		mini.fuel = game.ev ? [] : fuelMarks( E, N, R ); mini.charge = game.ev ? chargeMarks( E, N, R ) : []; /* what this car runs on */ mini.wash = washMarks( E, N, R ); mini.shop = shopMarks( E, N, R ); mini.dealer = dealerMarks( E, N, R ); mini.gig = gigMarks( E, N, R ); mini.cam = camMarks( E, N, R );
		mini.food = career.food.filter( f => Math.abs( f.x - vehicle.pos.x ) < R && Math.abs( f.z - vehicle.pos.z ) < R ).map( f => { const p = worldToEN( f.x, f.z ); return { E: p.E, N: p.N, done: career.found.food.has( f.k ) }; } );
		const G = career.goal; mini.goal = G ? { ...worldToEN( G.x, G.z ), col: kindCol( KIND_OF[ G.kind ] || G.kind ) } : null;
		mini.route = navLineEN();
		mini.events = mapEvents( vehicle.pos.x, vehicle.pos.z, Math.max( 650, R ) );
		{ const P = patrolMapMarks( vehicle.pos.x, vehicle.pos.z, 520 ); mini.heat = P.heat; mini.tasks = P.tasks; }
		mini.draw();
		miniDrawT = 0.25;

	}

	const ox = ( E - miniE ) / mini.mpp, oy = ( miniN - N ) / mini.mpp;
	const h = Math.PI - ( camYaw + orbit.yaw );
	mini.canvas.style.transform = `rotate(${ ( - h ).toFixed( 4 )}rad) translate(${ ( - ox ).toFixed( 2 )}px,${ ( - oy ).toFixed( 2 )}px)`;
	miniCar.style.transform = `rotate(${ ( Math.PI - vehicle.yaw - h ).toFixed( 4 )}rad)`;
	// compass: an N that rides the edge of the frame on the side where north is
	if ( ! miniN_el ) { miniN_el = document.createElement( 'div' ); miniN_el.textContent = 'N'; miniN_el.style.cssText = 'position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:rgba(13,16,22,.82);border:1px solid rgba(255,255,255,.35);color:#ff5a48;font:700 12px/17px "Barlow Condensed",sans-serif;text-align:center;pointer-events:none;will-change:transform'; $( 'mapframe' ).appendChild( miniN_el ); }
	{ const nx = - Math.sin( h ), ny = - Math.cos( h ), R = miniFW / 2 - 12, k = R / Math.max( Math.abs( nx ), Math.abs( ny ), 1e-3 ); miniN_el.style.transform = `translate(${ ( nx * k ).toFixed( 1 )}px,${ ( ny * k ).toFixed( 1 )}px)`; }
	// the live city's other drivers (src/live.js): white dots with a blue ring, moved every frame like the arrow below
	{

		let L = []; try { L = started ? live.dots() : []; } catch { /* never break the minimap */ }
		const R = miniFW / 2 - 6, a = - h;
		while ( miniLive.length < Math.min( 24, L.length ) ) { const d = document.createElement( 'i' ); d.className = 'mm-live'; $( 'mapframe' ).appendChild( d ); miniLive.push( d ); }
		miniLive.forEach( ( el, i ) => {

			const q = L[ i ];
			if ( ! q ) { el.style.display = 'none'; return; }
			const dx = ( q.E - E ) / mini.mpp, dy = ( N - q.N ) / mini.mpp, x = dx * Math.cos( a ) - dy * Math.sin( a ), y = dx * Math.sin( a ) + dy * Math.cos( a );
			// a driver off the minimap sits on its edge, smaller, on the side where they are (15 Dec 2026: far drivers were nowhere)
			const k = Math.max( Math.abs( x ), Math.abs( y ) ) / R, far = k > 1;
			el.style.display = ''; el.classList.toggle( 'far', far ); el.style.transform = `translate(${ ( far ? x / k : x ).toFixed( 1 )}px,${ ( far ? y / k : y ).toFixed( 1 )}px)`;

		} );

	}

	// mission arrow (career.js missionTarget): a pulsing yellow arrow on the edge of the minimap pointing at the target, or a
	// marker on the target itself once it is on the map
	if ( ! miniG_el ) { miniG_el = document.createElement( 'div' ); miniG_el.id = 'mm-goal'; miniG_el.innerHTML = '<svg viewBox="0 0 34 34"><path d="M17 2 L30.5 16 L21.5 16 L21.5 31 L12.5 31 L12.5 16 L3.5 16 Z" fill="#ffd400" stroke="#111" stroke-width="2.5" stroke-linejoin="round"/></svg><em></em>'; $( 'mapframe' ).appendChild( miniG_el ); }
	const MT = started && ! inMenu ? career.missionTarget() : null;
	miniG_el.classList.toggle( 'on', !! MT );
	if ( MT && miniG_el.dataset.k !== MT.kind ) { miniG_el.dataset.k = MT.kind; const c = kindCol( KIND_OF[ MT.kind ] || MT.kind ); miniG_el.querySelector( 'path' ).setAttribute( 'fill', c ); miniG_el.lastChild.style.color = c; }
	if ( MT ) {

		const T = worldToEN( MT.x, MT.z ), a = - h, dx = ( T.E - E ) / mini.mpp, dy = ( N - T.N ) / mini.mpp;
		const x = dx * Math.cos( a ) - dy * Math.sin( a ), y = dx * Math.sin( a ) + dy * Math.cos( a );
		const R = miniFW / 2 - 18, m = Math.max( Math.abs( x ), Math.abs( y ) ), k = m > R ? R / m : 1;
		const rot = Math.atan2( x, - y ) * 180 / Math.PI, dl = Math.hypot( MT.x - vehicle.pos.x, MT.z - vehicle.pos.z );
		const nt = nav.target, nx = nt && nav.R && Math.hypot( nt.x - MT.x, nt.z - MT.z ) < 40 ? nav.next() : null, d = nx && dl > 60 ? nx.left : dl; // by road when the navigator leads there
		miniG_el.style.transform = `translate(${ ( x * k ).toFixed( 1 )}px,${ ( y * k - ( k < 1 ? 0 : 16 ) ).toFixed( 1 )}px)`; // on the map: the arrow stands over the target, tip down
		miniG_el.firstChild.style.rotate = ( k < 1 ? rot : 180 ) + 'deg';
		miniG_el.lastChild.textContent = d < 1000 ? Math.round( d / 10 ) * 10 + ' m' : ( d / 1000 ).toFixed( 1 ).replace( '.', ',' ) + ' km';

	}

}

function openMap() {

	nitroOff();
	if ( ! started || inMenu || spawning || paused ) return;
	mapOpen = true; hov.by = '';
	rumbleStop();
	keys.clear();
	if ( document.pointerLockElement ) document.exitPointerLock();
	$( 'bigmap' ).style.display = 'block';
	big.resize(); // the pad pans before the first draw: without a size that pan turned the centre into NaN (a blank map on the first open)
	const { E, N } = worldToEN( vehicle.pos.x, vehicle.pos.z );
	big.E = E; big.N = N; big.mpp = 2.2;
	big.car = { E, N, yaw: vehicle.yaw };
	big.zoneNow = game.run && game.run.type === 'drift' && game.run.state !== 'done' ? game.run.Z.id : null;
	if ( mapSmall() ) mapPanels( '' ); else mapLegend();
	big.districts = career.districts();
	big.food = career.food.map( f => { const p = worldToEN( f.x, f.z ); return { E: p.E, N: p.N, done: career.found.food.has( f.k ), name: f.name }; } );
	big.fuel = fuelMarks( E, N, 1e9 ); big.charge = chargeMarks( E, N, 1e9 ); big.wash = washMarks( E, N, 1e9 ); big.shop = shopMarks( E, N, 1e9 ); big.dealer = dealerMarks( E, N, 1e9 ); big.gig = gigMarks( E, N, 1e9 ); big.cam = camMarks( E, N, 1e9 );
	big.events = mapEvents( 0, 0, 1e9, true );
	{ const P = patrolMapMarks( 0, 0, 0 ); big.heat = P.heat; big.tasks = P.tasks; } // Kaardipatrull: the heat map while patrolling
	// the goal on the big map too (Martin, 14 Dec 2026: the minimap had Polt's address and its arrow, the big map nothing):
	// the mission target (a delivery's customer, the food place to pick up from, a sprint's finish) or else the career's goal
	{

		const M = career.missionTarget(), G = M || career.goal, C = career.courier;
		big.goal = G ? { ...worldToEN( G.x, G.z ), col: kindCol( KIND_OF[ G.kind ] || G.kind ), big: true,
			label: C && M && M.x === C.x && M.z === C.z ? C.to : career.pickup && M && M.x === career.pickup.x ? career.pickup.name : G.label || '' } : null;
		// far away: open wide enough to show the car and the goal together
		if ( big.goal && Math.hypot( big.goal.E - E, big.goal.N - N ) > 500 ) { big.fit( [ E, N, big.goal.E, big.goal.N ], 1.5 ); big.mpp = Math.max( 2.2, big.mpp ); }

	}
	navPick = false; navPanel();
	clearTimeout( mapNoteT ); delete $( 'bm-tip' ).dataset.was; $( 'bm-tip' ).classList.remove( 'warn' );
	$( 'bigmap' ).querySelector( '.title small' ).textContent = tripLock() || t( isTouch ? 'Puuduta kohta, kuhu tahad sõita' : 'Kliki kohta, kuhu tahad sõita' );
	$( 'bm-tip' ).innerHTML = mapTip();

}

// The big map's legend (Martin, 19 Dec 2026: "which colour means what"). Every row is drawn like its marker on the map; a row
// with a kind is a switch: a click hides that kind on the big map and the minimap (kept in store `maplg`). Open by default on a
// wide screen; on a phone always folded at first, behind the "Legend" button (mapPanels).
const LG = Object.assign( { open: null, off: [] }, store.get( 'maplg', null ) || {} );
const LG_ROWS = [ [ 'circuit' ], [ 'gym' ], [ 'sprint' ], [ 'drift', 'Drifti start' ], [ 'jump' ], [ 'fb' ], [ 'view' ], [ 'fuel' ], [ 'charge' ], [ 'wash' ], [ 'shop' ], [ 'dealer' ], [ 'food' ], [ 'cam' ], [ 'gig' ],
	[ 'dist', 'Linnaosa märgid', 'pill' ], [ 'live', 'Teised sõitjad', 'live' ] ];
const LG_INFO = [ [ 'Sina', 'me' ], [ 'Eesmärk', 'goal' ], [ 'Juba käidud', 'done' ], [ 'Mänguala piir', 'edge' ] ];
big.off = mini.off = new Set( LG.off );
setMapTheme( store.get( 'mapth', 'dark' ) ); // the map's own style, dark or light (src/map2d.js THEMES), for the minimap, the big map and the menu's maps
const poiSw = {};
function poiSwatch( k ) { // the legend's swatch: the map's own marker (map.js drawPoi), drawn once

	if ( poiSw[ k ] ) return poiSw[ k ];
	const c = document.createElement( 'canvas' ); c.width = c.height = 40;
	drawPoi( c.getContext( '2d' ), k, 20, 20, 2.3 ); return ( poiSw[ k ] = c.toDataURL() );

}
function mapLegend() {

	const el = $( 'bm-legend' );
	if ( LG.open === null ) LG.open = innerWidth > 760;
	el.style.display = LG.open ? '' : 'none';
	$( 'bm-lg' ).classList.toggle( 'on', LG.open );
	if ( ! LG.open ) return;
	el.scrollTop = 0;
	el.innerHTML = `<h4>${t( 'Legend' )}<small>${t( isTouch ? 'puuduta, et peita' : 'kliki, et peita' )}</small></h4>` +
		LG_ROWS.map( ( [ k, name, shape ] ) => `<button data-lg="${k}" class="${big.off.has( k ) ? 'off' : ''}">${POI_COL[ k ] ? `<i class="poi" style="background-image:url(${poiSwatch( k )})"></i>` : `<i class="${shape || 'dot'}" style="--c:${KINDS[ k ] ? KINDS[ k ].col : '#2c9bff'}"></i>`}${t( name || KINDS[ k ].name )}</button>` ).join( '' ) +
		'<hr>' + LG_INFO.map( ( [ name, shape ] ) => `<div><i class="${shape}" style="--c:${shape === 'done' ? DONE_COL : ME_COL}"></i>${t( name )}</div>` ).join( '' );
	for ( const b of el.querySelectorAll( 'button' ) ) b.onclick = () => {

		const k = b.dataset.lg;
		if ( big.off.has( k ) ) big.off.delete( k ); else big.off.add( k );
		LG.off = [ ...big.off ]; store.set( 'maplg', LG );
		b.classList.toggle( 'off', big.off.has( k ) );
		miniFW = 0; // the minimap redraws with the same layers
		track( 'map-legend', k, big.off.has( k ) ? 'off' : 'on' );

	};

}

// What the cursor is on (Martin, 20 Dec 2026): a card by the marker with its kind, name and what there is to know. The mouse
// points; with a pad, the arrow keys or a finger the crosshair in the middle does. `hov.by`: 'mouse', 'cross' or '' (nothing
// has moved since the map opened: no card over the car at once).
const hov = { by: '', x: 0, y: 0, key: '' };
function hoverText( h ) {

	const q = h.q, seen = q.done ? t( 'Juba käidud' ) : '';
	switch ( h.layer ) {

		case 'events': {

			const K = KINDS[ q.kind === 'step' ? 'view' : q.kind ] || KINDS.circuit;
			let best = null; for ( const id of q.ids || [] ) { const b = game.best( id ); if ( b && ( ! best || b.t < best.t ) ) best = b; }
			return { k: t( K.name ), n: q.label, s: seen || ( best ? t( 'Sinu parim' ) + ' ' + fmtTime( best.t ) : t( q.act || K.act ) ), c: q.col };

		}

		case 'fuel': case 'charge': case 'wash': case 'shop': case 'dealer': case 'food': case 'gig': case 'cam':
			return { k: t( KINDS[ h.layer ].name ), n: q.name || t( KINDS[ h.layer ].name ), s: [ q.sub && t( q.sub ), seen || t( KINDS[ h.layer ].act ) ].filter( Boolean ).join( ' | ' ), c: kindCol( h.layer ) };
		case 'districts': return { k: t( 'Linnaosa' ), n: q.name, s: `${q.done} / ${q.n} ${t( 'kohta leitud' )}`, c: '#2c9bff' };
		case 'goal': return { k: t( 'Eesmärk' ), n: q.label || t( 'Eesmärk' ), s: '', c: q.col };
		case 'marks': return { k: t( 'Sihtkoht' ), n: q.label, s: '', c: q.color };
		case 'tasks': return { k: t( KINDS.patrol.name ), n: t( 'Kas viga on parandatud?' ), s: '', c: KINDS.patrol.col };
		case 'live': return { k: t( 'Teine sõitja' ), n: q.name, s: '', c: '#2c9bff' };
		case 'places': return { k: t( 'Koht' ), n: q.name, s: '', c: '#e63b2e' };
		default: return { k: t( 'Sina' ), n: specOf( S.car ).name, s: streets.at( vehicle.pos.x, vehicle.pos.z ) || '', c: ME_COL };

	}

}

function bigHover() {

	const el = $( 'bm-hover' ), m = hov.by === 'mouse';
	const h = hov.by ? big.hit( m ? hov.x : big.w / 2, m ? hov.y : big.h / 2, m ? 13 : 18 ) : null;
	big.hot = h;
	if ( ! h ) { if ( hov.key ) { hov.key = ''; el.style.visibility = 'hidden'; } return; }
	const T = hoverText( h ), car = big.car, far = h.layer === 'car' || ! car ? 0 : Math.hypot( h.q.E - car.E, h.q.N - car.N );
	const sub = [ T.s, far > 30 ? fmtNavD( far ) : '' ].filter( Boolean ).join( ' | ' ), key = T.k + T.n + sub;
	if ( key !== hov.key ) {

		hov.key = key;
		el.children[ 0 ].textContent = T.k; el.children[ 1 ].textContent = T.n; el.children[ 2 ].textContent = sub; // (names of drivers: text, never HTML)
		el.style.setProperty( '--c', T.c || '#fff' ); el.style.visibility = 'visible';
		hov.w = el.offsetWidth; hov.h = el.offsetHeight;

	}

	// above the marker, under it at the top edge, never over the sides
	const gap = h.layer === 'goal' ? 34 : 20, x = Math.max( 8, Math.min( big.w - hov.w - 8, h.x - hov.w / 2 ) ), y = h.y - gap - hov.h < 66 ? h.y + gap : h.y - gap - hov.h;
	el.style.transform = `translate(${Math.round( x )}px,${Math.round( y )}px)`;

}

function closeMap() {

	mapOpen = false;
	keys.clear();
	$( 'bigmap' ).style.display = 'none';
	last = performance.now();

}

let mapNoteT = 0;
function mapNote( html, ms = 1800 ) { const el = $( 'bm-tip' ), was = el.dataset.was || el.innerHTML; el.dataset.was = was; el.innerHTML = html; el.classList.add( 'warn' ); clearTimeout( mapNoteT ); mapNoteT = setTimeout( () => { el.innerHTML = el.dataset.was; delete el.dataset.was; el.classList.remove( 'warn' ); }, ms ); }

// Trips from the map are for free roam only (Martin, 20 Dec 2026: with a Polt order on board a click took him straight to the
// customer): never during a run of any kind or with an order taken. Returns why not, or ''. A street record is no lock, it starts
// by itself in free roam: the trip ends it (career.jumped).
function tripLock() {

	if ( game.run || game.cine ) return t( 'Teleport töötab ainult vabas sõidus. Lõpeta enne režiim (pausimenüü).' );
	if ( career.onOrder ) return t( 'Teleport töötab ainult vabas sõidus. Vii tellimus kohale või loobu sellest (pausimenüü).' );
	return '';

}

const mapTip = () => t( tripLock() ? ( isTouch ? 'Lohista | näpista suumiks' : padSeen ? 'Kang liigutab | RT/LT suumib | <b>B</b> sulgeb' : 'Lohista | rullik suumib | <b>M</b> sulgeb' )
	: isTouch ? 'Lohista | näpista suumiks | <b>puuduta kohta</b> = teleport' : padSeen ? 'Kang liigutab | RT/LT suumib | <b>A</b> = teleport | <b>B</b> sulgeb' : 'Lohista | rullik suumib | <b>kliki</b> = teleport | <b>M</b> sulgeb' );

// the player's own click, tap, Enter or A on the big map. teleport() itself has no lock: the robots and the check scripts use it
function mapTrip( E, N ) { const why = tripLock(); if ( why ) mapNote( why, 3500 ); else teleport( E, N, true ); }

let tripN = 0;
async function teleport( E, N, street = false ) {

	let { x, z } = enToWorld( E, N );
	const a = areaAt( x, z );
	// the grey part of the map is outside the game: no teleport there (it used to drop you at the border)
	if ( ! a.inside ) { mapNote( t( 'See koht on mängualast väljas. Vali koht kaardi värvilisel osal.' ) ); return; }
	if ( a.d < 60 ) { x += a.nx * ( 60 - a.d ); z += a.nz * ( 60 - a.d ); }
	closeMap();
	// the player's click lands on the nearest street, in its lane and facing its way (Martin, 23 Dec 2026: a click on a house put
	// the car inside it); without the graph the old search for open ground round the spot, which now keeps out of houses
	const n = ++ tripN, q = street ? await nav.nearestStreet( x, z ) : null;
	if ( n !== tripN || street && tripLock() ) return;
	if ( q && areaAt( q.x, q.z ).inside ) ( { x, z } = q );
	keepYaw = q ? q.yaw : null;
	// a drift session does not travel: it used to run on at the new place, count 20 s "out of the area" and then stop the
	// game there with its results screen, in the middle of whatever the player was doing by then
	if ( game.run && game.run.type === 'drift' ) game.stop();
	// a teleport never starts a mode: landing on a drift pillar or the ski jump's pillar leaves it unarmed until the car drives off
	game.dzArmed = false; game.sjArmed = false; game.fbArmed = false;
	career.jumped( x, z );
	spawnAt( new THREE.Vector3( x, 0, z ) );
	toast( t( 'Teleport' ) );

}

{

	// big map: drag to pan, wheel / pinch to zoom, click or tap to teleport
	const c = $( 'bigc' ), pts = new Map();
	let moved = 0, pinch = 0;
	c.addEventListener( 'pointerdown', e => { try { c.setPointerCapture( e.pointerId ); } catch { /* synthetic */ } pts.set( e.pointerId, [ e.clientX, e.clientY ] ); moved = pts.size > 1 ? 99 : 0; pinch = 0; } );
	c.addEventListener( 'pointermove', e => {

		const p = pts.get( e.pointerId );
		if ( e.pointerType === 'mouse' ) { hov.by = 'mouse'; hov.x = e.offsetX; hov.y = e.offsetY; } else if ( p ) hov.by = 'cross';
		if ( ! p ) return;
		const dx = e.clientX - p[ 0 ], dy = e.clientY - p[ 1 ];
		if ( pts.size === 1 ) { big.pan( dx, dy ); moved += Math.abs( dx ) + Math.abs( dy ); }
		else {

			const [ a, b ] = [ ...pts.values() ];
			const d0 = Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] );
			p[ 0 ] = e.clientX; p[ 1 ] = e.clientY;
			const d1 = Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] );
			if ( d0 > 10 && d1 > 10 ) { const r = c.getBoundingClientRect(); big.zoomAt( d0 / d1, ( a[ 0 ] + b[ 0 ] ) / 2 - r.left, ( a[ 1 ] + b[ 1 ] ) / 2 - r.top ); }
			pinch = 1;
			return;

		}

		p[ 0 ] = e.clientX; p[ 1 ] = e.clientY;

	} );
	const up = e => {

		const had = pts.delete( e.pointerId );
		if ( had && e.type === 'pointerup' && moved < 8 && ! pinch && pts.size === 0 ) {

			if ( mapSmall() && ( LG.open || navOpen ) ) { mapPanels( '' ); return; } // the tap that folds a panel is not a trip
			const r = c.getBoundingClientRect(), p = big.toEN( e.clientX - r.left, e.clientY - r.top );
			if ( navPick || e.button === 2 ) navPickAt( p.E, p.N ); else mapTrip( p.E, p.N );

		}

	};
	c.addEventListener( 'pointerup', up );
	c.addEventListener( 'pointercancel', up );
	c.addEventListener( 'pointerleave', () => { if ( hov.by === 'mouse' ) hov.by = ''; } );
	c.addEventListener( 'contextmenu', e => e.preventDefault() ); // a right click picks a destination (pointerup with button 2)
	c.addEventListener( 'wheel', e => { e.preventDefault(); const r = c.getBoundingClientRect(); big.zoomAt( Math.exp( e.deltaY * 0.0015 ), e.clientX - r.left, e.clientY - r.top ); }, { passive: false } );
	$( 'bm-in' ).onclick = () => big.zoomAt( 0.6 );
	$( 'bm-out' ).onclick = () => big.zoomAt( 1 / 0.6 );
	$( 'bm-x' ).onclick = () => closeMap();
	$( 'bm-car' ).onclick = () => { const p = worldToEN( vehicle.pos.x, vehicle.pos.z ); big.E = p.E; big.N = p.N; };
	$( 'bm-pick' ).onclick = () => { navPick = ! navPick; if ( ! navPick ) $( 'bm-tip' ).innerHTML = mapTip(); if ( mapSmall() ) navOpen = false; navPanel(); };
	$( 'bm-nav-h' ).onclick = () => { if ( mapSmall() ) mapPanels( navOpen ? '' : 'nav' ); else { navOpen = ! navOpen; navPanel(); } };
	$( 'bm-n-fuel' ).onclick = () => navNearest( game.ev ? 'charge' : 'fuel' );
	$( 'bm-n-wash' ).onclick = () => navNearest( 'wash' ); $( 'bm-n-shop' ).onclick = () => navNearest( 'shop' );
	$( 'bm-n-food' ).onclick = () => navNearest( 'food' );
	$( 'bm-n-x' ).onclick = () => { nav.setDest( null ); navPick = false; if ( mapSmall() ) navOpen = false; navPanel(); track( 'nav', 'clear' ); };
	$( 'bm-lg' ).onclick = () => { if ( mapSmall() ) { mapPanels( LG.open ? '' : 'lg' ); return; } LG.open = ! LG.open; store.set( 'maplg', LG ); mapLegend(); };
	$( 'bm-th' ).onclick = () => { setMapTheme( mapTheme() === 'dark' ? 'light' : 'dark' ); store.set( 'mapth', mapTheme() ); miniFW = 0; track( 'map-theme', mapTheme() ); };

}

function updateBigMap( dt ) {

	const k = c => keys.has( c );
	const px = ( k( 'ArrowLeft' ) || k( 'KeyA' ) ? 1 : 0 ) - ( k( 'ArrowRight' ) || k( 'KeyD' ) ? 1 : 0 );
	const py = ( k( 'ArrowUp' ) || k( 'KeyW' ) ? 1 : 0 ) - ( k( 'ArrowDown' ) || k( 'KeyS' ) ? 1 : 0 );
	if ( px || py ) { big.pan( px * 600 * dt, py * 600 * dt ); hov.by = 'cross'; }
	try { big.live = live.dots(); } catch { big.live = []; }
	big.route = navLineEN();
	big.marks = nav.dest ? [ { ...worldToEN( nav.dest.x, nav.dest.z ), color: '#19a3ff', r: 8, label: nav.dest.label || t( 'Sihtkoht' ) } ] : [];
	if ( ( navPanelT -= dt ) <= 0 ) { navPanelT = 0.5; navPanel(); }
	bigHover();
	big.draw();

}

// ---------- HUD widgets: the rev counter and the minimap can be dragged anywhere, the minimap resized ----------
// A widget keeps its place as the fraction of the screen its centre sits at, so it survives a resized window.
// Untouched widgets stay where the stylesheet puts them. Double click puts a widget back.
const layout = store.get( 'hud', {} );
const widgets = [];
function placeWidgets() {

	for ( const w of widgets ) {

		const L = layout[ w.key() ], el = w.el;
		if ( ! L || isTouch ) { el.style.left = el.style.top = el.style.right = el.style.bottom = el.style.transform = ''; if ( w.size || w.box ) el.style.width = el.style.height = ''; continue; }
		if ( w.box && L.s ) { const B = w.box(); el.style.width = fitTo( L.s, B.w, innerWidth - 8 ) + 'px'; el.style.height = B.h ? fitTo( L.h || L.s, B.h, innerHeight - 8 ) + 'px' : ''; }
		if ( w.size && L.s ) { const lim = w.size(), k = w.ratio(), sz = Math.max( lim[ 0 ], Math.min( lim[ 1 ], innerWidth - 8, ( innerHeight - 8 ) * k, L.s ) ); el.style.width = sz + 'px'; el.style.height = sz / k + 'px'; }
		const bw = el.offsetWidth, bh = el.offsetHeight;
		const x = Math.max( 4, Math.min( innerWidth - bw - 4, L.x * innerWidth - bw / 2 ) ), y = Math.max( 4, Math.min( innerHeight - bh - 4, L.y * innerHeight - bh / 2 ) );
		el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.right = el.style.bottom = 'auto'; el.style.transform = 'none';

	}

	miniFW = 0;

}

// size: [ min, max ] width (or a function giving it), ratio: width / height (1 = square).
// box: () => { w: [ min, max ], h: [ min, max ] | null } instead of size = width and height are free (h null: the stylesheet's height).
const fitTo = ( v, lim, room ) => Math.max( lim[ 0 ], Math.min( lim[ 1 ], room, v ) );
function widget( el, key, { size = null, grip = null, click = null, ratio = () => 1, box = null } = {} ) {

	const lim = typeof size === 'function' ? size : () => size;
	const w = { el, key, size: size && lim, ratio, box };
	widgets.push( w );
	let mode = null, sx = 0, sy = 0, ox = 0, oy = 0, os = 0, oh = 0, moved = 0;
	const keep = () => { const r = el.getBoundingClientRect(); layout[ key() ] = { x: ( r.left + r.width / 2 ) / innerWidth, y: ( r.top + r.height / 2 ) / innerHeight, s: size || box ? r.width : 0, h: box ? r.height : 0 }; };
	el.addEventListener( 'pointerdown', e => {

		if ( e.button !== 0 ) return;
		if ( e.target.closest( 'button, input, [data-free]' ) ) { e.stopPropagation(); return; } // its own controls work as usual
		e.stopPropagation(); e.preventDefault();
		if ( e.pointerType === 'touch' || isTouch ) { if ( click ) click(); return; } // phones: fixed layout, a tap is a tap
		const r = el.getBoundingClientRect();
		mode = grip && e.target === grip ? 'size' : 'move';
		sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top; os = r.width; oh = r.height; moved = 0;
		try { el.setPointerCapture( e.pointerId ); } catch { /* synthetic */ }
		el.classList.add( 'drag' );

	} );
	el.addEventListener( 'pointermove', e => {

		if ( ! mode ) return;
		const dx = e.clientX - sx, dy = e.clientY - sy;
		moved = Math.max( moved, Math.abs( dx ) + Math.abs( dy ) );
		if ( moved < 5 ) return;
		if ( mode === 'size' && box ) {

			const B = box();
			el.style.width = fitTo( os + dx, B.w, innerWidth - ox - 4 ) + 'px';
			el.style.height = B.h ? fitTo( oh + dy, B.h, innerHeight - oy - 4 ) + 'px' : '';
			el.style.left = ox + 'px'; el.style.top = oy + 'px';

		} else if ( mode === 'size' ) {

			// the corner follows the mouse, the opposite corner stays put
			const k = ratio(), sz = Math.max( lim()[ 0 ], Math.min( lim()[ 1 ], innerWidth - ox - 4, ( innerHeight - oy - 4 ) * k, os + Math.max( dx, dy * k ) ) );
			el.style.width = sz + 'px'; el.style.height = sz / k + 'px';
			el.style.left = ox + 'px'; el.style.top = oy + 'px';
			miniFW = 0;

		} else {

			el.style.left = Math.max( 4, Math.min( innerWidth - el.offsetWidth - 4, ox + dx ) ) + 'px';
			el.style.top = Math.max( 4, Math.min( innerHeight - el.offsetHeight - 4, oy + dy ) ) + 'px';

		}

		el.style.right = el.style.bottom = 'auto'; el.style.transform = 'none';

	} );
	const end = e => {

		if ( ! mode ) return;
		const was = mode; mode = null;
		el.classList.remove( 'drag' );
		if ( moved < 5 ) { if ( e.type === 'pointerup' && was === 'move' && click ) click(); return; }
		keep(); store.set( 'hud', layout );

	};
	el.addEventListener( 'pointerup', end );
	el.addEventListener( 'pointercancel', end );
	el.addEventListener( 'dblclick', e => { if ( e.target.closest( 'button, input, [data-free]' ) ) return; e.preventDefault(); delete layout[ key() ]; store.set( 'hud', layout ); placeWidgets(); } );
	return w;

}

widget( $( 'tacho' ), () => S.tacho === 1 ? 'bar' : 'dial' ); // the dial and the strip each remember their own place
// the minimap: drag to move, drag the corner to resize; a click still opens the big map, as does M
let mapClickT = 0;
widget( $( 'mapframe' ), () => 'map', { size: [ 120, 560 ], grip: $( 'mapgrip' ), click: () => { clearTimeout( mapClickT ); mapClickT = setTimeout( openMap, 230 ); } } );
$( 'mapframe' ).addEventListener( 'dblclick', () => clearTimeout( mapClickT ) );
// the music player: a small bar or a square; each form remembers its own place and size
const mp = $( 'mp' ), mpKey = () => mp.classList.contains( 'max' ) ? 'mpx' : 'mp';
mp.classList.toggle( 'max', store.get( 'mpMax', false ) );
widget( mp, mpKey, { box: () => mp.classList.contains( 'max' ) ? { w: [ 190, 1000 ], h: [ 170, 1200 ] } : { w: [ 200, 900 ], h: null }, grip: mp.querySelector( '.grip' ) } );
function mpToggle() {

	const r = mp.getBoundingClientRect(), from = mpKey(), max = mp.classList.toggle( 'max' );
	store.set( 'mpMax', max );
	if ( ! max ) mp.classList.remove( 'list' ); // the playlist lives in the big form only
	// a form that was never placed opens where the other one stood: same left edge, bottom edge kept in the lower half of the screen
	if ( ! layout[ mpKey() ] && layout[ from ] ) {

		const w = max ? 200 : 340, h = max ? 200 : 52, top = r.top + r.height / 2 > innerHeight / 2 ? r.bottom - h : r.top;
		layout[ mpKey() ] = { x: ( r.left + w / 2 ) / innerWidth, y: ( top + h / 2 ) / innerHeight, s: w, h };
		store.set( 'hud', layout );

	}

	placeWidgets();
	updateMiniPlayer();

}

addEventListener( 'resize', placeWidgets );
applyTacho();

// ---------- street name: the street the car is on, top left ----------
const streets = new StreetFinder();
let streetT = 0, streetName = null;
function updateStreet( dt ) {

	if ( ( streetT -= dt ) > 0 ) return;
	streetT = 0.3;
	const n = streets.at( vehicle.pos.x, vehicle.pos.z );
	if ( n === streetName ) return;
	streetName = n;
	const el = $( 'street' );
	el.textContent = n;
	el.style.display = n ? '' : 'none';

}

// ---------- frame rate: counter, and render resolution that follows the device ----------
// The range comes from the graphics tier (quality.js): a pixel budget and a ceiling, and a floor below which the tier
// itself is the thing to change (the governor steps a tier down once the resolution sits on the floor and 60 is not held).
// (ss: Ultra draws more pixels than the screen has, its anti-aliasing)
const maxPR = () => { const q = TIERS[ S.detail ]; return Math.min( window.devicePixelRatio * ( q.ss || 1 ), q.prMax, Math.sqrt( q.px / ( innerWidth * innerHeight ) ) ); };
// The floor: a phone on its own path never goes below 0.9 (0.55 turned the picture to mush and did not cure the stutter,
// which was never the GPU), the full look not below 80 % of its best; the two low tiers go to 0.5 / 0.6 of a CSS pixel.
// (22 Dec 2026: Kõrge and Täis down to 72 %, not 80: the pass now stretches the scene sharply over a canvas that keeps its
// size (src/lookfx.js), which costs the nine reads of the stretch at the canvas' size; a fifth fewer scene pixels pays for them
// and leaves more room before the governor has to change the whole tier. Ultra, and ?nostretch, stay at 80 %.)
const minPR = () => { const q = TIERS[ S.detail ]; return Math.min( MAX_PR, q.id >= 3 ? MAX_PR * ( lookFx.stretch && ! q.ultra ? 0.72 : 0.8 ) : q.id === 2 && isTouch ? 0.9 : q.prMin ); };
let MAX_PR = maxPR();
let gpuBound = false;
let pr = Math.min( MAX_PR, isTouch ? 1.25 : 1.75 ), slowN = 0, fpsN = 0, fpsT = 0, fpsAvg = 60, adaptT = 0;
// The look pass (Kõrge, Täis) keeps the canvas at the tier's best resolution and draws only the scene at the scaler's
// (22 Dec 2026, src/lookfx.js): the pass stretches the frame sharply, where the browser stretched the canvas bilinearly, and
// a step of the scaler no longer resizes the canvas' own buffers. cpr: the canvas' pixel ratio; rs (declared by `lite`):
// the scene's share of it. The light tiers and Ultra are as before: canvas and scene one size.
let cpr = pr;
function setPR( v ) {

	if ( vr && vr.on ) return; // the headset's target has its own size
	v = Math.max( 0.3, v );
	const q = TIERS[ S.detail ], c = lookFx.stretch && ! q.lite && ! q.ultra ? Math.max( v, MAX_PR ) : v;
	if ( Math.abs( v - pr ) < 0.01 && Math.abs( c - cpr ) < 0.005 ) return;
	pr = v; rs = Math.min( 1, v / c );
	if ( Math.abs( c - cpr ) >= 0.005 ) { cpr = c; renderer.setPixelRatio( c ); renderer.setSize( viewW || innerWidth, viewH || innerHeight ); }

}
const adaptDt = [];
renderer.setPixelRatio( pr ); setPR( pr );
function frameStats( dt, playing ) {

	fpsN ++; fpsT += dt;
	if ( fpsT >= 0.5 ) {

		fpsAvg = fpsN / fpsT;
		const el = $( 'fps' );
		el.textContent = Math.round( fpsAvg ) + ' FPS';
		el.classList.toggle( 'low', fpsAvg < 28 );
		fpsN = 0; fpsT = 0;

	}

	governor.frame( dt, playing );
	// the benchmark: the level's best resolution for this screen, held (devices are compared at the same settings)
	if ( bench.on ) { if ( ladder.step ) ladder.clear( true ); MAX_PR = maxPR(); setPR( MAX_PR ); adaptT = 0; adaptDt.length = 0; return; }
	if ( ! playing ) { adaptT = 0; adaptDt.length = 0; return; }
	adaptT += dt;
	if ( adaptT < 0 ) return; // held back after a trip (trySpawn): those frames are loading
	adaptDt.push( dt );
	if ( adaptT < 1.5 ) return;
	// Judge the GPU by the typical frame (the median), not the average: a loading hitch of 200 ms pulled the average under
	// 52 and the resolution came down, although drawing was never the slow part.
	adaptDt.sort( ( x, y ) => x - y );
	const f = 1 / adaptDt[ adaptDt.length >> 1 ];
	adaptT = 0; adaptDt.length = 0;
	let np = pr;
	MAX_PR = maxPR();
	if ( gpuTimer.ok ) {

		// With the GPU's own clock (8 Dec 2026) the resolution follows only what the pixels cost: a frame that is slow
		// because of the JS (draw calls, loading) left the old rule lowering the resolution, and the picture went soft
		// without getting any faster. The slot is the pacer's (8.3 ms at 120 on a 240 Hz screen), at most 60 FPS's.
		// never below 12.5 ms (9 Dec 2026): sharpness is not traded for more than 80 FPS; at a 120 slot on a 240 Hz screen the
		// picture sat on its lowest resolution chasing 8.3 ms
		const slot = Math.max( 12.5, Math.min( 1000 / 60, pacer.vs * pacer.n ) ), gm = gpuTimer.median( 90 );
		gpuBound = gm > 0.8 * slot;
		if ( gm > 0.88 * slot ) { np = Math.max( minPR(), pr - ( gm > 1.3 * slot ? 0.15 : 0.08 ) ); slowN = 3; }
		else if ( gm < 0.55 * slot * ( pr / Math.min( MAX_PR, pr + 0.1 ) ) ** 2 && -- slowN < 0 ) np = Math.min( MAX_PR, pr + 0.1 );

	} else {

		// aim for 60: step down when the typical frame is under 54, come back up after two steady windows
		if ( f < 54 ) { np = Math.max( minPR(), pr - ( f < 40 ? 0.15 : 0.08 ) ); slowN = 2; }
		else if ( f > 58.5 && -- slowN < 0 ) np = Math.min( MAX_PR, pr + 0.1 );

	}

	np = Math.min( np, MAX_PR );
	setPR( np );

}

// ---------- shadows: buildings, trees and props cast, everything lit receives ----------
// Shadow flags for what was just added to the streamed groups, before its first frame. Left to the once-a-second
// sweep, a new chunk was drawn first without shadows and then switched: a second shader set-up for every mesh, all in one frame.
function tagNew() {

	for ( const grp of STREAMED ) for ( const o of grp.children ) if ( ! o.userData.tg ) { o.userData.tg = 1; o.traverse( tagOne ); }

}

// the kept shadow map (see sun.shadow.autoUpdate): drawn again when the car has gone a step from where it was last drawn,
// after a second, or soon after new scenery came in; the box is centred then (placeSun, ahead of the car) and stays put
// in between, so the shadows of what stands still never crawl. The step grows with speed (0.6 s of driving, 6..24 m, at
// most 45 % of the box's half width): at 144 km/h it was drawn every 6 m, seven times a second, and those were the slow
// frames. Not on a frame that let new meshes in (reveal.js): both are first-draw work for the card, it waits up to three frames.
const shadowCache = { x: 1e9, z: 1e9, t: 0, dirty: true, fresh: false, n: 0 };
// The shadow pass's own programs: src/depth-warm.js (the specks that make them ahead; 24 Dec 2026, made to work on a real start on 25 Dec).
const depthWarm = new DepthWarm( renderer, scene, camera, store, () => [ [ world.cards ? world.cards.depth : null, [ 2, 1 ] ] ] );
let depthKey = '';
function warmDepth() { if ( sun.castShadow ) depthWarm.arm(); }
function updateShadows( dt ) {

	const C = shadowCache, p = vehicle.pos;
	// The warm-up specks of the shadow pass (depth-warm.js): stood up again whenever the state the programs depend on may have changed (the level,
	// the menu, a trip's end), redrawn into the map at once while they stand (also behind the loading screen, where the game's clock all but
	// stands), gone after three real maps; no shadows, no specks.
	const dk = ( inMenu ? 'm' : '' ) + ( spawning ? 's' : '' ) + S.detail + ( sun.castShadow ? 'c' : '' );
	if ( dk !== depthKey ) { depthKey = dk; if ( sun.castShadow ) depthWarm.arm(); else depthWarm.rest(); }
	carWarmTick();
	if ( sun.castShadow && depthWarm.tick() ) { C.dirty = true; C.t = Math.max( C.t, 0.13 ); C.wait = 9; }
	C.t += dt;
	const fresh = C.fresh; C.fresh = false;
	if ( ! sun.castShadow ) return;
	const moved = Math.hypot( p.x - C.x, p.z - C.z ), ext = sun.shadow.camera.right || 60;
	const slow = C.slow || 1; // (the load ladder: a longer step and wait in a heavy place)
	const step = Math.min( ext * 0.45, Math.max( 6, Math.min( 24, Math.hypot( vehicle.vel.x, vehicle.vel.z ) * 0.6 ) ) * slow );
	if ( moved > step || C.t > slow || ( C.dirty && C.t > 0.12 ) ) {

		if ( fresh && ( C.wait = ( C.wait || 0 ) + 1 ) < 4 ) return; // at most three frames late
		C.wait = 0;
		placeSun();
		sun.shadow.needsUpdate = true;
		C.x = p.x; C.z = p.z; C.t = 0; C.dirty = false; C.n ++;

	}

}

function tagShadows() { scene.traverse( tagOne ); }

function tagOne( o ) {

	{

		if ( ! o.isMesh || o.userData.sh || o === sky || o === wall ) return;
		o.userData.sh = 1;
		const m = Array.isArray( o.material ) ? o.material[ 0 ] : o.material;
		if ( ! m || m.isShaderMaterial || m.isMeshBasicMaterial || m.transparent ) return;
		o.receiveShadow = true;
		// light graphics: the thousands of instanced props, trees and parked cars cast no shadow (each caster is drawn a
		// second time into the shadow map); buildings, the streets' solid parts and the cars still do
		if ( o.isInstancedMesh ) { o.userData.tgc = 1; o.castShadow = ! lite; } else if ( m.isMeshStandardMaterial ) o.castShadow = true;

	}

}

const _bs = new THREE.Sphere();
function inShadowBox( o ) {

	shadowCache.fresh = true; // any new mesh: the shadow map waits a frame (updateShadows)
	if ( ! o.castShadow || ! sun.castShadow ) return false;
	if ( o.isInstancedMesh ) return true;
	const g = o.geometry; if ( ! g ) return false;
	if ( ! g.boundingSphere ) g.computeBoundingSphere();
	o.updateWorldMatrix( true, false );
	_bs.copy( g.boundingSphere ).applyMatrix4( o.matrixWorld );
	const t = sun.target.position, r = sun.shadow.camera.right * 1.45 + _bs.radius;
	return ( _bs.center.x - t.x ) ** 2 + ( _bs.center.z - t.z ) ** 2 < r * r;

}

function placeSun() {

	// keep the shadow box around the car, snapped to shadow texels so edges do not crawl
	const ext = sun.shadow.camera.right, tex = ext * 2 / sun.shadow.mapSize.x;
	const p = vehicle.pos;
	// ahead of the car by 0.8 s of driving, at most 40 % of the half width (the car drives a step towards the middle and
	// past it before the next draw, see updateShadows)
	const sp = Math.hypot( vehicle.vel.x, vehicle.vel.z ), la = sp > 0.1 ? Math.min( sp * 0.8, ext * 0.4 ) / sp : 0;
	const fx = Math.round( ( p.x + vehicle.vel.x * la ) / tex ) * tex, fz = Math.round( ( p.z + vehicle.vel.z * la ) / tex ) * tex;
	sun.target.position.set( fx, p.y, fz );
	sun.position.set( fx, p.y, fz ).addScaledVector( SUN_DIR, 300 );
	sun.target.updateMatrixWorld();

}

// ---------- the drone (Martin, 23 Dec 2026): flown by hand from the standing car or after the driven one ----------
// The flight, the battery, the range and the photo test are src/drone-core.js, the model, the buzz and the screen src/drone.js.
// Free roam only: a run, a viewpoint's shot, a wash, a trip, the replay and photo mode put it back on the car at once.
// Notes: .claude/rules/drone.md
let droneWant = false, droneCam = false, droneShotT = 0, droneInv = store.get( 'droneInv', true ); // droneInv: looking up and down the other way round (Martin, 23 Dec 2026), I swaps it
const dTouch = { x: 0, y: 0, up: 0, id: null, x0: 0, y0: 0 }, _do = new THREE.Vector3(), _dv = new THREE.Vector3();
const droneFree = () => started && ! inMenu && ! spawning && ! mapOpen && ! photo && ! replay && ! bench.on && ! wash.busy && ! wash.gun && ! game.run && ! game.cine && ! ( hub && hub.open ) && ! shopCard.open;
function droneLock() { if ( isTouch || ! canvasEl.requestPointerLock ) return; try { const r = canvasEl.requestPointerLock(); if ( r && r.catch ) r.catch( () => {} ); } catch { /* the hand on a mouse button looks round instead */ } }
function droneUi() {

	document.body.classList.toggle( 'drone-pilot', drone.piloting );
	if ( ! drone.piloting && document.pointerLockElement === canvasEl ) document.exitPointerLock();
	drone.keysFor = '';
	$( 'p-drone' ).textContent = t( drone.on ? 'Droon tagasi autosse' : 'Droon' );

}

// T, the pause menu's button, the page on Sõida: up from the roof (after a moving car straight away), or back down
function droneKey() {

	if ( drone.on ) { if ( drone.recall( 'hand' ) ) droneUi(); return; }
	if ( ! droneFree() ) { if ( started && ! inMenu && game.run ) toast( t( 'Droon lendab ainult vabasõidus' ), 2200 ); return; }
	if ( paused ) setPaused( false );
	const moving = Math.abs( vehicle.speed ) > 2.5;
	if ( ! drone.launch( vehicle, moving, audio ) ) { toast( `${t( 'Drooni aku laeb' )}: ${Math.round( drone.s.batt * 100 )} %`, 2200 ); return; }
	track( 'drone', moving ? 'follow' : 'pilot' );
	keys.clear(); nitroOff();
	droneUi();
	if ( moving ) drone.say( t( 'Droon lendab sulle järele' ), 3000 ); else droneLock();

}

// by hand <-> after the car
function droneFollow() {

	if ( drone.piloting ) { if ( drone.follow() ) { droneUi(); drone.say( t( 'Sõida, droon tuleb järele' ), 3000 ); track( 'drone', 'follow' ); } }
	else if ( drone.following ) {

		if ( Math.abs( vehicle.speed ) > 2.5 ) { drone.view ? drone.say( t( 'Peata auto, et drooni ise juhtida' ), 2600 ) : toast( t( 'Peata auto, et drooni ise juhtida' ), 2200 ); return; }
		if ( drone.pilot() ) { keys.clear(); nitroOff(); droneUi(); droneLock(); }

	}

}

// while it follows: the drone's picture or the car's own camera with the drone in the sky
function droneView() { if ( ! drone.following ) return; drone.view = ! drone.view; droneUi(); toast( t( drone.view ? 'Drooni vaade' : 'Auto vaade' ) ); }

function droneOff() {

	const was = drone.on;
	if ( droneFog ) { scene.fog.near = droneFog[ 0 ]; droneFog = null; }
	drone.dock(); drone.s.ev.length = 0;
	if ( drone.root && ( drone.root.visible || was ) ) drone.land();
	droneUi();

}

// The picture: saved like photo mode's, and every landmark that is the subject of it for the first time counts (board drone.fotod)
function droneShot() {

	if ( ! drone.on || ! drone.view || drone.mode === 'home' || droneShotT > 0 || paused ) return;
	droneShotT = 0.7;
	drone.camera( camera ); camera.updateMatrixWorld();
	present( scene, camera );
	savePicture();
	career.onPhoto();
	const s = drone.s;
	const fresh = drone.shoot( camera, ( T, ty ) => {

		// nothing between the lens and it (the landmark's own walls stop the ray short of its middle: that far is not asked)
		_dv.set( T.x - s.x, ty - s.y, T.z - s.z );
		const d = _dv.length(), far = d - Math.max( T.r * 1.5, 18 );
		return far <= 1 || ! world.raycast( _do.set( s.x, s.y, s.z ), _dv.divideScalar( d ), far );

	} );
	track( 'drone', 'shot', fresh.map( T => T.id ).join( ',' ) );
	if ( ! fresh.length ) { drone.say( t( 'Pilt salvestatud' ), 1500 ); return; }
	for ( const T of fresh ) { xp.add( 150, t( 'Droonifoto' ), 'photo' ); game.pop( t( 'MAAMÄRK PILDIL' ), 'good', 3.5, `${t( T.name )} | ${drone.found.size}/${DRONE_TARGETS.length}` ); }
	account.score( DRONE_BOARD, drone.found.size, S.car, presetOf( S.aid ) );

}

// a key while the drone is up; true = the drone took it
function droneKeyDown( e ) {

	drone.padOn = false;
	if ( drone.mode === 'home' ) return false;
	const acts = CTL.actionsOfKey( e.code ), enter = e.code === 'Enter' || e.code === 'NumpadEnter';
	if ( drone.piloting ) {

		// by hand the whole keyboard is the drone's (E and Q climb and sink, they shift no gears)
		if ( e.repeat ) return true;
		if ( e.code === 'Escape' || acts.includes( 'drone' ) ) droneKey();
		else if ( enter ) droneShot();
		else if ( e.code === 'KeyF' ) droneFollow();
		else if ( e.code === 'KeyI' ) { droneInv = ! droneInv; store.set( 'droneInv', droneInv ); drone.say( t( droneInv ? 'Üles-alla vaade: pööratud' : 'Üles-alla vaade: tavaline' ), 2200 ); }
		else if ( acts.includes( 'pause' ) ) setPaused( true );
		else keys.add( e.code );
		return true;

	}

	// after the car: the car is driven as ever; Enter takes the picture, F hands the drone back
	if ( e.repeat ) return false;
	if ( enter && drone.view ) { droneShot(); return true; }
	if ( e.code === 'KeyF' ) { droneFollow(); return true; }
	return false;

}

// the pad while the drone is up; true = it is the drone's alone (by hand). After the car the pad drives: only D-pad down
// (the picture) and, standing, X (take the drone in hand) are the drone's; RB, the camera button, changes the view (keyAction).
function dronePad( gp, ev, dt ) {

	drone.padOn = true;
	if ( drone.mode === 'home' ) return false;
	if ( drone.following ) {

		if ( ev[ 13 ] && drone.view && ! career.hasOffer() ) { ev[ 13 ] = false; droneShot(); }
		if ( ev[ 2 ] && Math.abs( vehicle.speed ) < 2.5 ) { ev[ 2 ] = false; droneFollow(); }
		return false;

	}

	const dz = v => Math.abs( v ) < 0.15 ? 0 : ( v - Math.sign( v ) * 0.15 ) / 0.85, I = drone.inp, b = i => gp.buttons[ i ] || { value: 0, pressed: false }, z = camera.fov / 60;
	I.right += dz( gp.axes[ 0 ] || 0 ); I.fwd -= dz( gp.axes[ 1 ] || 0 );
	I.yaw -= dz( gp.axes[ 2 ] || 0 ) * dt * 2.2 * z; I.pitch -= dz( gp.axes[ 3 ] || 0 ) * dt * 1.5 * z * ( droneInv ? - 1 : 1 );
	I.up += b( 7 ).value - b( 6 ).value;
	if ( b( 10 ).pressed ) I.boost = true;
	const zm = ( b( 4 ).pressed ? 1 : 0 ) - ( b( 5 ).pressed ? 1 : 0 );
	if ( zm ) I.zoom = Math.exp( zm * dt * 1.4 );
	if ( ev[ 0 ] ) droneShot(); else if ( ev[ 2 ] ) droneFollow(); else if ( ev[ 1 ] ) droneKey(); else if ( ev[ 9 ] ) setPaused( true );
	return true;

}

// the frame's input while the drone is flown by hand: the keys, the touch stick and the pad fly it, the car stands held
function droneInput( dt ) {

	const k = c => keys.has( c ) ? 1 : 0, I = drone.inp, z = camera.fov / 60;
	I.fwd = k( 'KeyW' ) - k( 'KeyS' ) + dTouch.y;
	I.right = k( 'KeyD' ) - k( 'KeyA' ) + dTouch.x;
	I.up = Math.max( k( 'KeyE' ), k( 'Space' ) ) - k( 'KeyQ' ) + dTouch.up;
	I.boost = !! ( k( 'ShiftLeft' ) || k( 'ShiftRight' ) );
	I.yaw += ( k( 'ArrowLeft' ) - k( 'ArrowRight' ) ) * dt * 1.6 * z;
	I.pitch += ( k( 'ArrowUp' ) - k( 'ArrowDown' ) ) * dt * 1.1 * z * ( droneInv ? - 1 : 1 );
	pollPad( dt );
	ctl.throttle = 0; ctl.brake = 0; ctl.steer = 0; ctl.handbrake = true; ctl.nitro = 0;
	return IDLE_IN;

}

function droneFrame( dt ) {

	if ( ! started || inMenu ) return;
	if ( spawning ) { if ( drone.on ) droneOff(); return; }
	if ( droneWant ) { droneWant = false; if ( ! drone.on ) droneKey(); }
	if ( drone.on && ( game.run || game.cine || wash.busy || wash.gun || shopCard.open ) ) { droneOff(); toast( t( 'Droon tuli tagasi autosse' ), 1800 ); return; }
	droneShotT -= dt;
	const was = drone.on, ev = drone.update( dt, vehicle, camera );
	for ( const e of ev ) {

		if ( e === 'home:batt' ) toast( t( 'Drooni aku on tühi. Droon tuleb tagasi.' ), 2800 );
		else if ( e === 'home:sig' ) toast( t( 'Levi kadus. Droon tuleb tagasi.' ), 2800 );
		else if ( e === 'low' ) drone.say( t( 'Aku alla 20 %' ), 4000 );
		else if ( e === 'weak' ) drone.say( t( 'Levi nõrk' ), 3000 );
		else if ( e === 'dock' ) track( 'drone', 'dock', drone.s.why );

	}

	if ( ev.length || was !== drone.on ) droneUi();
	// the lens' focus: after the car the car; by hand the lens finds it itself in the drawn frame (0: src/drone-lens.js, the autofocus)
	const seen = drone.on && drone.view;
	if ( seen ) { const s = drone.s; droneFocus = drone.following ? Math.hypot( s.lx - s.x, s.ly - s.y, s.lz - s.z ) : 0; }
	// a long lens looks through the haze: its near edge moves out with the zoom, its far end (where the world's edge hides) stays
	const zoom = seen && drone.piloting ? Math.min( 1, Math.max( 0, Math.log2( 60 / drone.s.fov ) / 3 ) ) : 0;
	if ( zoom > 0 && ! droneFog ) droneFog = [ scene.fog.near, scene.fog.far ];
	if ( droneFog ) { scene.fog.near = droneFog[ 0 ] + ( droneFog[ 1 ] - droneFog[ 0 ] ) * 0.45 * zoom; if ( zoom <= 0 ) droneFog = null; }

}

// the drone's screen: its buttons (touch), the stick that flies it and the two that climb and sink
{

	const el = $( 'drone' );
	const knob = () => { const i = el.querySelector( '.dr-sl i' ); if ( i ) i.style.transform = `translate(${ ( dTouch.x * 34 ).toFixed( 0 ) }px,${ ( - dTouch.y * 34 ).toFixed( 0 ) }px)`; };
	el.addEventListener( 'pointerdown', e => {

		const a = e.target.closest( '[data-a]' ), h = e.target.closest( '[data-h]' ), st = e.target.closest( '.dr-sl' );
		if ( ! a && ! h && ! st ) return;
		e.preventDefault(); audio.unlock();
		if ( a ) { const k = a.dataset.a; if ( k === 'shot' ) droneShot(); else if ( k === 'follow' ) droneFollow(); else if ( k === 'view' ) droneView(); else droneKey(); }
		else if ( h ) dTouch.up = h.dataset.h === 'up' ? 1 : - 1;
		else { dTouch.id = e.pointerId; dTouch.x0 = e.clientX; dTouch.y0 = e.clientY; try { st.setPointerCapture( e.pointerId ); } catch { /* old browsers */ } }

	} );
	el.addEventListener( 'pointermove', e => { if ( e.pointerId !== dTouch.id ) return; const c = v => Math.max( - 1, Math.min( 1, v / 50 ) ); dTouch.x = c( e.clientX - dTouch.x0 ); dTouch.y = - c( e.clientY - dTouch.y0 ); knob(); } );
	const end = e => { if ( e.pointerId === dTouch.id ) { dTouch.id = null; dTouch.x = dTouch.y = 0; knob(); } else dTouch.up = 0; };
	for ( const n of [ 'pointerup', 'pointercancel' ] ) el.addEventListener( n, end );
	// the mouse on the picture: a click takes the mouse (the look), the next ones take pictures
	canvasEl.addEventListener( 'pointerdown', e => { if ( ! drone.piloting || e.pointerType !== 'mouse' || e.button !== 0 || paused ) return; if ( document.pointerLockElement === canvasEl ) droneShot(); else droneLock(); } );

}

// ---------- photo mode: the world stands still, the camera is free around the car ----------
let photo = null;
function photoMode( on ) {

	if ( on ) {

		if ( ! started || inMenu || spawning || mapOpen || photo || replay ) return;
		if ( paused ) setPaused( false );
		photo = { yaw: camYaw + Math.PI + 0.6, pitch: 0.18, dist: 8 };
		keys.clear();
		if ( document.pointerLockElement ) document.exitPointerLock();
		$( 'hud' ).style.display = 'none'; $( 'touch' ).style.display = 'none'; $( 'photo' ).style.display = 'flex';

	} else if ( photo ) {

		photo = null;
		$( 'hud' ).style.display = 'block'; if ( isTouch ) $( 'touch' ).style.display = 'block'; $( 'photo' ).style.display = 'none';
		last = performance.now();

	}

}

function photoFrame( dt ) {

	const k = c => keys.has( c ), P = photo;
	P.yaw += ( ( k( 'KeyA' ) || k( 'ArrowLeft' ) ? 1 : 0 ) - ( k( 'KeyD' ) || k( 'ArrowRight' ) ? 1 : 0 ) ) * dt * 1.2;
	P.pitch = Math.max( - 0.05, Math.min( 1.4, P.pitch + ( ( k( 'KeyW' ) || k( 'ArrowUp' ) ? 1 : 0 ) - ( k( 'KeyS' ) || k( 'ArrowDown' ) ? 1 : 0 ) ) * dt * 0.8 ) );
	P.dist = Math.max( 3.2, Math.min( 60, P.dist * Math.exp( ( ( k( 'KeyQ' ) ? 1 : 0 ) - ( k( 'KeyE' ) ? 1 : 0 ) ) * dt * 1.2 ) ) );
	const p = vehicle.vpos, c = Math.cos( P.pitch );
	camera.position.set( p.x + Math.sin( P.yaw ) * c * P.dist, p.y + 0.5 + Math.sin( P.pitch ) * P.dist, p.z + Math.cos( P.yaw ) * c * P.dist );
	const gy = world.ground( camera.position.x, camera.position.z, p.y + 3 ) + 0.25;
	if ( camera.position.y < gy ) camera.position.y = gy;
	camera.lookAt( p.x, p.y + 0.35, p.z );
	if ( camera.fov !== 44 ) { camera.fov = 44; camera.updateProjectionMatrix(); }
	skyTo( 1 / 60 );
	dirt.frame();
	present( scene, camera );

}

function photoSave() {

	if ( ! photo ) return;
	present( scene, camera );
	career.onPhoto();
	savePicture();

}

// the frame on the canvas as a PNG (photo mode, the drone's camera)
function savePicture() {

	canvasEl.toBlob( b => {

		if ( ! b ) return;
		const name = 'tallinn-racing-' + new Date().toISOString().slice( 0, 19 ).replace( /[:T]/g, '-' ) + '.png';
		// phones: the share sheet (save to photos, send on); computers: a download
		if ( isTouch && navigator.canShare ) {

			const f = new File( [ b ], name, { type: 'image/png' } );
			if ( navigator.canShare( { files: [ f ] } ) ) { navigator.share( { files: [ f ], title: 'Tallinn Racing' } ).catch( () => {} ); return; }

		}

		const a = document.createElement( 'a' );
		a.href = URL.createObjectURL( b );
		a.download = 'tallinn-racing-' + new Date().toISOString().slice( 0, 19 ).replace( /[:T]/g, '-' ) + '.png';
		a.click();
		setTimeout( () => URL.revokeObjectURL( a.href ), 4000 );

	}, 'image/png' );

}

// ---------- replay (19 Dec 2026, step 1): the last 25 s again, three cameras, slow motion, a frame for the phone ----------
// The world stands as it was left (nothing streams while the film runs, so what the car drove past stays loaded) and only the
// player's car moves, from the transforms kept in `rbuf`. Notes: .claude/rules/game-modes.md "Replay".
const rbuf = new ReplayBuffer(), rpSt = replayState(), rpAhead = replayState(), rpMark = new ReplayMark(), _rv = new THREE.Vector3(), _rf = new THREE.Vector3();
let filmer = null, rpSmoke = 0, rpCool = 0, rpAir = null, rpDrift = 0, rpOffer = null;
const RP_NAMES = { chase: 'Järel', low: 'Madal', side: 'Kõrvalt', tv: 'Tele', track: 'Rajal', phone: 'Telefon', free: 'Vaba', full: 'Täisekraan', tall: '9:16', wide: '16:9' };
function fitView() {

	const [ w, h ] = replay ? frameSize( replay.frame, innerWidth, innerHeight ) : [ innerWidth, innerHeight ], whole = w === innerWidth && h === innerHeight;
	viewW = whole ? 0 : w; viewH = whole ? 0 : h;
	camera.aspect = w / h; camera.updateProjectionMatrix();
	renderer.setSize( w, h );
	const s = canvasEl.style;
	s.left = whole ? '' : Math.round( ( innerWidth - w ) / 2 ) + 'px'; s.top = whole ? '' : Math.round( ( innerHeight - h ) / 2 ) + 'px'; s.right = s.bottom = whole ? '' : 'auto';
	if ( whole ) { s.width = s.height = ''; }
	// the bar sits under a frame that leaves room below it, else over its lower edge
	if ( replay ) $( 'replay' ).classList.toggle( 'under', innerHeight - h > 120 );

}

function replayOpen( src ) {

	if ( ! started || inMenu || spawning || mapOpen || photo || replay || bench.on || wash.busy || wash.gun || ( hub && hub.open ) ) return;
	if ( rbuf.secs < 2 ) { toast( t( 'Kordust veel pole. Sõida natuke.' ), 1800 ); return; }
	if ( paused ) setPaused( false );
	replayOfferOff();
	// the eight seconds round the last big moment, else the last eight
	const m = rbuf.marks.filter( m => m.t > rbuf.t0 + 0.5 && m.t <= rbuf.t1 ).pop();
	const a = Math.max( rbuf.t0, Math.min( rbuf.t1 - 2, m ? m.t - 5 : rbuf.t1 - 8 ) );
	// b: the clip's end (the cut on the timeline). three seconds after the moment, so what came of it is in it
	replay = { t: a, a, b: m ? Math.min( rbuf.t1, Math.max( a + 2, m.t + 3 ) ) : rbuf.t1, grab: '', cut: false, play: true, rate: 1, cam: 'phone', frame: REPLAY_FRAMES.includes( S.rpFrame ) ? S.rpFrame : 'full', idle: 0, drag: false,
		wF: 0, wR: 0, R: replayRig() };
	replay.R.trees = replayTrees;
	replay.R.hand.wide = S.rpPhone === 'wide';
	replay.R.orb.yaw = camYaw + Math.PI + 0.6;
	lookFx.flow( 0 ); // the streaks of speed stood in the picture as the last driven frame left them
	rbuf.at( a, rpSt );
	_rf.set( 0, 0, 1 ).applyQuaternion( rpSt.quat ); replay.R.dir.set( _rf.x, 0, _rf.z );
	const mid = rbuf.at( m ? m.t : rbuf.t1, rpSt );
	_rf.set( 0, 0, 1 ).applyQuaternion( mid.quat );
	replay.code = clipCode( mid.pos.x, mid.pos.z, Math.atan2( _rf.x, _rf.z ), Math.max( 0, CAR_SPECS.findIndex( c => c.id === S.car ) ) );
	rpMark.set( 'tallinn.racing' ); // (Martin, 19 Dec: the address alone in the picture; the clip's own link goes into the share text, where it can be tapped)
	keys.clear();
	if ( document.pointerLockElement ) document.exitPointerLock();
	$( 'hud' ).style.display = 'none'; $( 'touch' ).style.display = 'none'; $( 'replay' ).style.display = 'flex';
	document.body.classList.add( 'rp-open' );
	$( 'rp-marks' ).replaceChildren( ...rbuf.marks.filter( m => m.t > rbuf.t0 && m.t <= rbuf.t1 ).map( m => { const i = document.createElement( 'i' ); i.style.left = ( m.t - rbuf.t0 ) / rbuf.secs * 100 + '%'; return i; } ) );
	$( 'rp-ha' ).title = t( 'Klipi algus (I)' ); $( 'rp-hb' ).title = t( 'Klipi lõpp (O)' );
	if ( game.beacons ) game.beacons.hide( true );
	loadDriver(); // the bystander's figure ("Telefon"), 147 kB: there by the time that camera is chosen
	fitView(); replayUI();
	track( 'replay', 'open', src + ( m ? ' ' + m.kind : '' ) );

}

function replayClose() {

	if ( ! replay ) return;
	replayRecStop( false ); replayDoneClose();
	replay = null; if ( filmer ) filmer.hide();
	if ( game.beacons ) game.beacons.hide( false );
	fitView();
	document.body.classList.remove( 'rp-open' );
	$( 'hud' ).style.display = 'block'; if ( isTouch ) $( 'touch' ).style.display = 'block'; $( 'replay' ).style.display = 'none'; $( 'replay' ).classList.remove( 'idle' );
	keys.clear();
	last = performance.now();

}

// the whole film can be looked through; outside the cut it stands still (playing goes round inside the cut)
function replaySeek( tt ) { const P = replay; if ( ! P || rpRec || rpClip ) return; P.t = Math.max( rbuf.t0, Math.min( rbuf.t1, tt ) ); P.R.cut = true; P.idle = 0; if ( P.play && ( P.t < P.a || P.t > P.b ) ) { P.play = false; replayUI(); } }
// one end of the cut ('a' the start, 'b' the end) to time tt; the picture shows the frame it is put on
function replayCut( edge, tt, push ) {

	const P = replay; if ( ! P || rpRec || rpClip ) return;
	const c = clipCut( P, edge, tt, rbuf.t0, rbuf.t1, push ); P.a = c.a; P.b = c.b;
	P.t = P[ edge ]; P.R.cut = true; P.idle = 0;
	if ( ! P.cut ) { P.cut = true; track( 'replay', 'cut' ); }
	replayUI();

}
// the free camera: turned by dragging on the picture, the right stick, zoomed by the wheel, the triggers, Q / E
function replayOrbit( dyaw, dpitch, zoom = 1 ) { const P = replay; if ( ! P || P.cam !== 'free' || rpClip ) return; const O = P.R.orb; O.yaw += dyaw; O.pitch = Math.max( - 0.05, Math.min( 1.4, O.pitch + dpitch ) ); O.dist = Math.max( 3.2, Math.min( 30, O.dist * zoom ) ); P.idle = 0; }
function replayUI() {

	const P = replay; if ( ! P ) return;
	$( 'rp-play' ).textContent = P.play ? '❚❚' : '▶'; $( 'rp-play' ).setAttribute( 'aria-label', t( P.play ? 'Peata' : 'Mängi' ) );
	$( 'rp-rate' ).textContent = ( P.rate === 1 ? '1' : P.rate === 0.5 ? '0,5' : '0,25' ) + '×';
	{ const b = $( 'rp-hold' ), wide = P.R.hand.wide; b.style.display = P.cam === 'phone' ? '' : 'none'; b.classList.toggle( 'wide', wide ); b.title = t( wide ? 'Filmi püsti (V)' : 'Filmi külili (V)' ); b.setAttribute( 'aria-label', b.title ); }
	$( 'rp-cam' ).textContent = t( RP_NAMES[ P.cam ] ); $( 'rp-frame' ).textContent = t( P.frame === 'full' && isNarrow() ? 'Terve' : RP_NAMES[ P.frame ] );
	// the cut on the timeline, and how long the clip comes out (slow motion makes it longer)
	const x = v => ( v - rbuf.t0 ) / Math.max( 0.01, rbuf.secs ) * 100, s = $( 'rp-tl' ).style;
	s.setProperty( '--a', x( P.a ) + '%' ); s.setProperty( '--b', x( P.b ) + '%' );
	$( 'rp-time' ).textContent = ( ( P.b - P.a ) / P.rate ).toFixed( 1 ).replace( '.', getLang() === 'en' ? '.' : ',' ) + ' s';

}

function replayKey( code ) {

	const P = replay; if ( ! P ) return;
	P.idle = 0;
	if ( rpRec ) { if ( code === 'Escape' ) replayRecStop( false ); return; } // while the clip is filmed nothing changes under it
	if ( rpClip ) { if ( code === 'Escape' ) replayDoneClose(); return; }
	if ( code === 'Escape' || code === 'KeyK' ) return replayClose();
	if ( code === 'Space' || code === 'Enter' ) { P.play = ! P.play; if ( P.play && ( P.t >= P.b - 0.05 || P.t < P.a ) ) { P.t = P.a; P.R.cut = true; } }
	else if ( code === 'KeyC' ) { P.cam = REPLAY_CAMS[ ( REPLAY_CAMS.indexOf( P.cam ) + 1 ) % REPLAY_CAMS.length ]; P.R.cut = true; track( 'replay', 'cam', P.cam ); }
	else if ( code === 'KeyV' ) { if ( P.cam !== 'phone' ) return; P.R.hand.wide = ! P.R.hand.wide; S.rpPhone = P.R.hand.wide ? 'wide' : 'tall'; store.set( 'rpPhone2', S.rpPhone ); track( 'replay', 'phone', S.rpPhone ); }
	else if ( code === 'KeyS' ) { P.rate = REPLAY_RATES[ ( REPLAY_RATES.indexOf( P.rate ) + 1 ) % REPLAY_RATES.length ]; }
	else if ( code === 'KeyF' ) { P.frame = REPLAY_FRAMES[ ( REPLAY_FRAMES.indexOf( P.frame ) + 1 ) % REPLAY_FRAMES.length ]; S.rpFrame = P.frame; store.set( 'rpFrame', P.frame ); fitView(); track( 'replay', 'frame', P.frame ); }
	else if ( code === 'ArrowLeft' ) replaySeek( P.t - ( P.play ? 0.5 : 0.1 ) ); else if ( code === 'ArrowRight' ) replaySeek( P.t + ( P.play ? 0.5 : 0.1 ) );
	else if ( code === 'KeyI' ) replayCut( 'a', P.t, true ); else if ( code === 'KeyO' ) replayCut( 'b', P.t, true );
	else if ( code === 'KeyQ' || code === 'KeyE' ) replayOrbit( 0, 0, code === 'KeyQ' ? 1.15 : 1 / 1.15 );
	replayUI();

}

// Does a tree hide the car (a) from a camera at b? A spruce is green to the ground, a small tree nearly so; of a tall tree only the
// trunk's surroundings count (the line runs under its crown). Also a camera that stands in a tree.
const _rt = [];
function replayTrees( a, b ) {

	const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot( dx, dz ) || 1, ux = dx / l, uz = dz / l;
	for ( let s = Math.min( 6, l ); ; s = Math.min( l, s + 8 ) ) {

		for ( const e of world.treesNear( a.x + ux * s, a.z + uz * s, 5.5, _rt ) ) {

			const T = e.c && e.c.treeData; if ( ! T ) continue;
			const k = ( e.x - a.x ) * ux + ( e.z - a.z ) * uz, off = Math.abs( ( e.x - a.x ) * uz - ( e.z - a.z ) * ux ), w = T.conif[ e.i ] ? Math.min( 3.2, 0.8 + e.h * 0.16 ) : e.h < 8 ? 1.4 : 0.6;
			if ( k > 2 && ( k < l && off < w || Math.hypot( e.x - b.x, e.z - b.z ) < w + 1 ) ) return true;

		}
		if ( s >= l ) return false;

	}

}

function replayFrame( dt ) {

	const P = replay;
	if ( P.play && ! P.drag ) { P.t += dt * P.rate; if ( P.t >= P.b ) { if ( rpRec ) P.t = P.b; else { P.t = P.a; P.R.cut = true; } } }
	const st = rbuf.at( P.t, rpSt ), moving = P.play && ! P.drag;
	// the wheels turn with the film: slowly in slow motion, so the rim is seen going round (replay.js wheelRate)
	if ( moving ) { P.wF += wheelRate( st.omF, P.rate ) * dt; P.wR += wheelRate( st.omR, P.rate ) * dt; }
	car.root.position.copy( st.pos ); car.root.quaternion.copy( st.quat );
	vehicle.wheels.forEach( ( w, i ) => {

		const v = car.wheels[ i ];
		v.pivot.position.y = Math.min( car.wheelTop ? car.wheelTop[ i ] : Infinity, 0.56 + ( car.sit || 0 ) + ( - 0.05 - st.len[ i ] ) );
		v.pivot.rotation.y = w.front ? st.steer : 0;
		v.spin.rotation.x = w.front ? P.wF : P.wR;

	} );
	if ( car.moto ) { car.root.updateMatrixWorld(); car.moto.pose( moving ? dt * P.rate : 0, { steer: st.steer, thr: st.throttle || 0, soft: MOTO_SOFT( world.surface( st.pos.x, st.pos.z ) ), air: st.pos.y - world.ground( st.pos.x, st.pos.z, st.pos.y ) > 1 ? 1 : 0 } ); }
	car.root.updateMatrixWorld();
	const gy = world.ground( st.pos.x, st.pos.z, st.pos.y );
	// tyre smoke where the rear tyres smoked
	vehicle.wheels.forEach( ( w, i ) => {

		if ( w.front ) return;
		if ( ! moving || st.smoke < 0.03 ) return smoke.emit( i, 0, null, null, 0 );
		car.wheels[ i ].pivot.getWorldPosition( _rv ); _rv.y = gy + 0.05;
		smoke.emit( i, st.smoke, _rv, st.vel, dt * P.rate );

	} );
	smoke.update( moving ? dt * P.rate : 0 );
	_rf.set( 0, 0, 1 ).applyQuaternion( st.quat );
	car.shadow.position.set( st.pos.x, gy + 0.1, st.pos.z ); car.shadow.rotation.z = Math.atan2( _rf.x, _rf.z );
	car.shadow.material.opacity = 0.7 * Math.max( 0, 1 - ( st.pos.y - gy - 0.6 ) / 6 );
	_up.set( 0, 1, 0 ); if ( st.pos.y - gy < 1.2 ) _up.applyQuaternion( st.quat );
	carShadow.update( car.root, gy, _up, sun.castShadow, 0.42 * Math.max( 0, 1 - ( st.pos.y - gy - 0.6 ) / 8 ) );
	const [ w, h ] = [ viewW || innerWidth, viewH || innerHeight ];
	const cut = P.R.cut;
	replayCamera( camera, P.cam, st, ( x, z, y ) => world.ground( x, z, y ), P.R, moving ? dt : 1, h > w, ( o, d, far ) => world.raycast( o, d, far ), s => rbuf.at( Math.min( rbuf.t1, P.t + s ), rpAhead ) );
	skyTo( dt );
	// Sound. In slow motion the engine turns slower with the film (a quarter of the revs at 0.25: lower and slower, as slowed
	// tape), and so do the tyres and the wind. A film that stands is silent, and its throttle is held open a little: a lift is what
	// the engine voice answers with bangs in the pipe (its afterfire is played by the page, past the mute), and a pause is no lift.
	if ( audio.ctx ) audio.update( Math.max( 320, st.rpm * P.rate ), moving ? st.throttle : Math.max( 0.2, st.throttle ), moving ? Math.min( 1, Math.max( 0, Math.abs( st.slide ) - 0.14 ) * 2.8 ) : 0, Math.abs( st.speed ) * P.rate, 0, ! moving ); // (the film keeps the slide angle only: heard from 8 deg, full by 28)
	dirt.frame();
	// "Telefon": the bystander's arms and phone, and the film on its screen (filmer.js)
	if ( P.cam === 'phone' ) { if ( ! filmer ) filmer = new Filmer( scene ); filmer.pose( camera, P.R.hand, P.t - P.a ); filmer.film( renderer, camera, P.R.hand, dt, lite, cut, w, h ); } else if ( filmer ) filmer.hide();
	present( scene, camera );
	rpMark.draw( renderer, w, h );
	// the bar: where the film is; it goes away while the film runs untouched (a screen recording wants a clean picture)
	$( 'rp-head' ).style.left = ( P.t - rbuf.t0 ) / Math.max( 0.01, rbuf.secs ) * 100 + '%';
	replayRecTick();
	P.idle = moving ? P.idle + dt : 0;
	$( 'replay' ).classList.toggle( 'idle', P.idle > 2.6 );

}

// big moments: a real jump or a long slide puts a mark in the film and, in free roam, offers the replay for a few seconds
function replayWatch( dt ) {

	rpCool -= dt;
	const J = game.jump;
	if ( J && J.air ) { rpAir = rpAir || { t: 0, d: 0 }; rpAir.t = J.t; rpAir.d = J.d; }
	else if ( rpAir ) { if ( rpAir.t >= 1.1 || rpAir.d >= 18 ) replayHigh( 'jump', 0.2 ); rpAir = null; }
	if ( vehicle.drift > 0.5 && Math.abs( vehicle.slide ) > 0.3 && Math.abs( vehicle.speed ) > 9 ) rpDrift += dt;
	else { if ( rpDrift >= 3.5 ) replayHigh( 'drift', 0.3 ); rpDrift = 0; }
	if ( rpOffer ) {

		rpOffer.t += dt;
		if ( ! rpOffer.on && rpOffer.t > 1.3 ) { rpOffer.on = true; replayOfferPlace(); $( 'rp-offer' ).classList.add( 'on' ); track( 'replay', 'offer', rpOffer.kind ); }
		else if ( rpOffer.on && rpOffer.t > rpOffer.at ) replayOfferPlace();
		// 17 s on screen (Martin, 20 Dec 2026: a player could not reach the key in 7); the film (REPLAY_SECS) is long enough to still hold the moment at the end
		if ( rpOffer.t > 18.5 || paused || game.run ) replayOfferOff();

	}

}

function replayHigh( kind, back ) {

	rbuf.mark( kind, back );
	if ( rpCool > 0 || game.run || game.hold || game.cine ) return;
	rpCool = 45; rpOffer = { t: 0, on: false, kind };

}

// ---- the clip (19 Dec 2026, Martin: "peaks olema lihtsalt share nupp"): "Jaga" films the picture itself, from the start of
// the cut to its end at the speed and with the camera and frame that are set, with the game's sound,
// and then offers the phone's share sheet (or a download). MediaRecorder on the canvas' own stream: what is seen is what is
// filmed, in real time, bar and buttons not in it (they are the page, not the canvas). Notes: game-modes.md "Replay".
let rpRec = null;
const RP_MIME = [ 'video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm' ];
function replayCanRec() { return typeof MediaRecorder !== 'undefined' && !! canvasEl.captureStream && RP_MIME.some( m => MediaRecorder.isTypeSupported( m ) ); }
function replayRecStart() {

	const P = replay; if ( ! P || rpRec ) return;
	if ( ! replayCanRec() ) { toast( t( 'See brauser ei oska klippi salvestada. Kasuta ekraanisalvestust.' ), 3200 ); track( 'replay', 'share-no' ); return; }
	replayDoneClose();
	// the clip is as sharp as the canvas: for the time it is filmed the picture's short side is at least 720 pixels (a phone
	// that plays at a low pixel ratio would hand TikTok a 400 pixel film)
	const pr0 = pr, need = 720 / Math.min( viewW || innerWidth, viewH || innerHeight ); if ( need > pr ) setPR( Math.min( 2, need ) );
	const mime = RP_MIME.find( m => MediaRecorder.isTypeSupported( m ) ), stream = canvasEl.captureStream( 60 );
	let tap = null;
	try { if ( audio.ctx && audio.comp ) { tap = audio.ctx.createMediaStreamDestination(); audio.comp.connect( tap ); for ( const a of tap.stream.getAudioTracks() ) stream.addTrack( a ); } } catch ( e ) { tap = null; }
	const px = canvasEl.width * canvasEl.height, rec = new MediaRecorder( stream, { mimeType: mime, videoBitsPerSecond: Math.round( Math.max( 6e6, Math.min( 16e6, px * 6 ) ) ), audioBitsPerSecond: 128000 } );
	const R = rpRec = { rec, tap, stream, mime, pr0, chunks: [], t0: P.a, t1: P.b, stop: false, ok: false };
	rec.ondataavailable = e => { if ( e.data && e.data.size ) R.chunks.push( e.data ); };
	rec.onstop = () => {

		try { if ( tap ) audio.comp.disconnect( tap ); } catch ( e ) { /* gone */ }
		for ( const tr of stream.getTracks() ) tr.stop();
		if ( rpRec === R ) rpRec = null;
		setPR( R.pr0 );
		document.body.classList.remove( 'rp-rec' );
		if ( ! R.ok || ! R.chunks.length ) return;
		const type = mime.split( ';' )[ 0 ], ext = type === 'video/mp4' ? 'mp4' : 'webm', blob = new Blob( R.chunks, { type } );
		replayDone( blob, 'tallinn-racing-' + new Date().toISOString().slice( 0, 19 ).replace( /[:T]/g, '-' ) + '.' + ext, type );

	};
	P.t = R.t0; P.play = true; P.drag = false; P.R.cut = true; P.wF = P.wR = 0;
	document.body.classList.add( 'rp-rec' );
	rec.start( 500 );
	track( 'replay', 'rec', P.cam + ' ' + P.frame + ' ' + P.rate + ' ' + Math.round( P.b - P.a ) + 's' );
	replayUI();

}

// each frame of the film while it is being filmed: the bar's progress, and the end
function replayRecTick() {

	const R = rpRec, P = replay; if ( ! R ) return;
	if ( ! P ) return replayRecStop( false );
	$( 'rp-recbar' ).style.width = Math.round( 100 * Math.min( 1, ( P.t - R.t0 ) / Math.max( 0.1, R.t1 - R.t0 ) ) ) + '%';
	if ( P.t >= R.t1 - 0.02 || ! P.play ) replayRecStop( P.play );

}

function replayRecStop( ok ) { const R = rpRec; if ( ! R || R.stop ) return; R.stop = true; R.ok = ok; if ( replay ) replay.play = false; try { R.rec.stop(); } catch ( e ) { rpRec = null; document.body.classList.remove( 'rp-rec' ); } replayUI(); }
let rpClip = null;
function replayDone( blob, name, type ) {

	rpClip = { blob, name, type, url: URL.createObjectURL( blob ), file: null };
	try { rpClip.file = new File( [ blob ], name, { type } ); } catch ( e ) { /* very old */ }
	const can = rpClip.file && navigator.canShare && navigator.canShare( { files: [ rpClip.file ] } );
	$( 'rp-vid' ).src = rpClip.url; $( 'rp-send' ).style.display = can ? '' : 'none';
	$( 'rp-note' ).textContent = can ? '' : t( 'See brauser ei ava jagamisakent. Laadi klipp alla ja postita sealt.' );
	$( 'rp-done' ).style.display = 'flex';
	track( 'replay', 'clip', type + ' ' + Math.round( blob.size / 1e5 ) / 10 + 'MB' + ( can ? ' share' : '' ) );

}

function replayDoneClose() { if ( ! rpClip ) return; $( 'rp-done' ).style.display = 'none'; $( 'rp-vid' ).pause(); $( 'rp-vid' ).removeAttribute( 'src' ); URL.revokeObjectURL( rpClip.url ); rpClip = null; }
$( 'rp-share' ).onclick = replayRecStart;
$( 'rp-recx' ).onclick = () => replayRecStop( false );
$( 'rp-back' ).onclick = replayDoneClose;
$( 'rp-send' ).onclick = () => { if ( ! rpClip ) return; track( 'replay', 'share' ); navigator.share( { files: [ rpClip.file ], title: 'Tallinn Racing', text: t( 'Proovi ise samas kohas:' ) + ' https://tallinn.racing/c/' + ( replay ? replay.code : '' ) } ).then( () => track( 'replay', 'shared' ) ).catch( () => {} ); };
$( 'rp-save' ).onclick = () => { if ( ! rpClip ) return; const a = document.createElement( 'a' ); a.href = rpClip.url; a.download = rpClip.name; a.click(); track( 'replay', 'save' ); };

// under the turn card when that holds the top middle; looked at twice a second, a route can start or end meanwhile
function replayOfferPlace() {

	rpOffer.at = rpOffer.t + 0.5;
	const r = $( 'navcard' ).getBoundingClientRect(), mid = r.height && r.left < innerWidth / 2 && r.right > innerWidth / 2;
	const top = Math.max( hudSlot(), mid ? Math.round( r.bottom + 8 ) : 0 ) + 'px', el = $( 'rp-offer' );
	if ( el.style.top !== top ) el.style.top = top;

}

function replayOfferOff() { rpOffer = null; $( 'rp-offer' ).classList.remove( 'on' ); }
$( 'rp-offer' ).onclick = () => replayOpen( 'offer' );
$( 'rp-x' ).onclick = replayClose;
$( 'rp-play' ).onclick = () => replayKey( 'Space' );
$( 'rp-rate' ).onclick = () => replayKey( 'KeyS' );
$( 'rp-cam' ).onclick = () => replayKey( 'KeyC' );
$( 'rp-frame' ).onclick = () => replayKey( 'KeyF' );
$( 'rp-hold' ).onclick = () => replayKey( 'KeyV' );
// the timeline: a finger within reach of a handle takes that end of the cut (and keeps its distance to it, so nothing jumps),
// anywhere else it winds the film
{

	const tl = $( 'rp-tl' ), tAt = x => { const r = $( 'rp-in' ).getBoundingClientRect(); return rbuf.t0 + ( x - r.left ) / Math.max( 1, r.width ) * rbuf.secs; };
	let id = null, off = 0;
	tl.addEventListener( 'pointerdown', e => {

		const P = replay; if ( ! P || rpRec || rpClip || id !== null || e.button > 0 ) return;
		e.preventDefault(); id = e.pointerId; tl.setPointerCapture( id );
		const d = k => { const r = $( 'rp-h' + k ).getBoundingClientRect(); return Math.abs( e.clientX - ( r.left + r.width / 2 ) ); }, da = d( 'a' ), db = d( 'b' );
		P.grab = Math.min( da, db ) <= ( e.pointerType === 'mouse' ? 11 : 24 ) ? ( da <= db ? 'a' : 'b' ) : 'head';
		P.drag = true; tl.dataset.grab = P.grab;
		if ( P.grab === 'head' ) { off = 0; replaySeek( tAt( e.clientX ) ); } else { off = P[ P.grab ] - tAt( e.clientX ); replayCut( P.grab, P[ P.grab ] ); }

	} );
	tl.addEventListener( 'pointermove', e => { const P = replay; if ( ! P || e.pointerId !== id ) return; const tt = tAt( e.clientX ) + off; if ( P.grab === 'head' ) replaySeek( tt ); else replayCut( P.grab, tt ); } );
	const up = e => {

		if ( e.pointerId !== id ) return;
		id = null; delete tl.dataset.grab;
		const P = replay; if ( ! P ) return;
		if ( P.grab === 'b' && P.play ) { P.t = Math.max( P.a, P.b - 1.5 ); P.R.cut = true; } // the end just set is seen running into it
		P.grab = ''; P.drag = false;

	};
	for ( const ev of [ 'pointerup', 'pointercancel', 'lostpointercapture' ] ) tl.addEventListener( ev, up );

}
addEventListener( 'pointermove', () => { if ( replay ) replay.idle = 0; } );
addEventListener( 'pointerdown', () => { if ( replay ) replay.idle = 0; } );

$( 'ph-save' ).onclick = photoSave;
$( 'ph-x' ).onclick = () => photoMode( false );
$( 'ph-in' ).onclick = () => { if ( photo ) photo.dist = Math.max( 3.2, photo.dist / 1.25 ); };
$( 'ph-out' ).onclick = () => { if ( photo ) photo.dist = Math.min( 60, photo.dist * 1.25 ); };
canvasEl.addEventListener( 'wheel', e => { if ( replay ) { e.preventDefault(); replayOrbit( 0, 0, Math.exp( e.deltaY * 0.0012 ) ); return; } if ( photo ) { e.preventDefault(); photo.dist = Math.max( 3.2, Math.min( 60, photo.dist * Math.exp( e.deltaY * 0.0012 ) ) ); } else if ( drone.on && drone.view && ! paused && ! mapOpen ) { e.preventDefault(); drone.inp.zoom = Math.exp( e.deltaY * 0.0018 ); } }, { passive: false } );

// ---------- start ----------
// Far trees as pictures of the near models (treecards.js): the atlas is drawn once the tree models are in, at the tier's
// picture size, and again only when a tier with another size is chosen.
const CARD_LIGHT = { sunDir: SUN_DIR, sunCol: sun.color.clone().multiplyScalar( sun.intensity ), sky: hemi.color.clone().multiplyScalar( hemi.intensity ), ground: hemi.groundColor.clone().multiplyScalar( hemi.intensity ) };
function cardSetup( q ) {

	if ( ! world.foliage.lib ) return;
	const c = world.cardCell;
	if ( ! world.cards || ! c || c[ 0 ] !== q.cards[ 0 ] ) { world.initCards( renderer, CARD_LIGHT, q.cards ); shadowCache.dirty = true; }
	world.cards.patchUniforms.uDark.value = q.shade;

}

// no parked car on the bus depot's course, before a car wash or in a way in (nopark.js)
const keepOutOfTheWay = ( x, z ) => bussiparkKeepOut( x, z ) || trolliKeepOut( x, z ) || kopliKeepOut( x, z ) || iceClear( x, z ) || noPark( WASH_DATA, x, z ) || onShelter( x, z ) || chargeKeepOut( x, z ) || shopKeepOut( x, z ) || dragKeepOut( x, z ); // (a charging stall is kept for the player)
function applyDetail() {

	forgetWarm(); // (the benchmark and the settings come here without setTier)
	if ( applyDetail.was !== undefined && applyDetail.was !== S.detail ) dropIdlePrograms();
	applyDetail.was = S.detail;
	warmPost();
	warmDepth(); // (a level with shadows after one without: the shadow pass's programs, before a caster needs them)
	// A new level is new programs for every material (another target, shadows on or off). What is in view links on the next frame, which a change
	// of level always cost; what is loaded but out of view used to link when the car first turned to it, one frame at a time. Those are made now,
	// off the frame (25 Dec 2026: scripts/perf/shaders.py put the car at the start after a change of level and counted seven).
	if ( typeof started !== 'undefined' && started && ! inMenu ) warmUp( scene ).catch( () => {} );
	ladder.clear( true ); // (the tier's own values come back below)


	const q = TIERS[ S.detail ], light = q.id <= 2;
	// Ultra (src/ultra.js): the look target without MSAA and with a depth texture the post passes read
	if ( q.ultra ) ultraSetup();
	ultraOn = !! q.ultra;
	if ( ! q.lite ) {

		const dt = q.ultra ? ultra.depth : null;
		if ( lookRT.samples !== q.msaa || lookRT.depthTexture !== dt ) { lookRT.samples = q.msaa; lookRT.depthTexture = dt; lookRT.resolveDepthBuffer = false; lensWas = false; lookRT.dispose(); }

	}
	setLite( q.lite );
	carEnv.setTier( q.id );
	FX.v.value.set( q.fx[ 0 ], q.fx[ 1 ], q.fx[ 2 ], 0 );
	setGlint( q );
	world.radius = q.world;
	world.crown = q.crown; world.setPoolTrees( q.id >= 3 ); world.treeLod();
	cardSetup( q );
	roads.poolProps = q.id >= 3; // furniture by 2 km block on the upper tiers (pool.js); chunks loaded from now on
	world.foliage.setDetail( q.foliage[ 0 ], q.foliage[ 1 ] );
	roads.radius = q.roads; roads.farR = Math.max( q.roads, q.world ); roads.farPaint = q.id >= 2;
	roads.setBatch( BATCH === null ? q.id >= 3 : BATCH, q.roads > 1 ? 40 : 25 ); // street surfaces in one draw call a material (street-batch.js); on from Kõrge up until real phones are measured, ?batch=1 / ?batch=0 by hand
 // plain streets as far as the ground is drawn (far-streets.js)
	raceway.mobR = q.id >= 3 ? 420 : 200; // hydrants, lockers, bike hoops: near the car only on the light tiers
	fenceSamples.value = q.lite ? 0 : q.ultra ? 0 : q.msaa || 0;
	roads.fence = q.fence; roads.propRing = q.propRing; roads.propLod();
	roads.parked.phone = q.parked;
	roads.parked.drawR = q.parkR || Infinity; // parked cars drawn only this near on the light tiers (14 Dec 2026)
	cityCars.max = q.cityCars;
	smoke.setMax( q.smoke );
	roads.parked.clear = vehicle.pos; roads.parked.extra = AUDIENCE.concat( JARVE_CARS );
	roads.parked.keepOut = keepOutOfTheWay;
	facades.radius = q.facR; // photos stay on the walls further out, so the change to drawn walls happens in the distance (below zero: no photos)
	facades.sharp = ! light; // the sharpening costs four extra texture reads: the full look only
	facades.maxTex = q.facTex; // photo facades at full resolution on computers; phones a quarter of the pixels (upload + mipmaps)
	facades.lite = light; charge.lite = light; landmarks.lite = light;
	farCity.set( q.id >= 3 );
	const fog = q.id >= 3 && farCity.ready ? FAR_FOG : q.fog;
	scene.fog.near = fog[ 0 ]; scene.fog.far = fog[ 1 ]; droneFog = null;
	world.setAO( q.ao, Math.min( 420, q.fog[ 1 ] * 0.6 ) );
	WALL_AO.value = WALL_AO_OFF ? 0 : q.wallAO ?? 1; // walls darker at the foot and low in a street canyon (world.js buildingMaterial)
	// shadows: none at all on the lowest tier (the shadow pass draws every caster a second time: 0.9 M triangles a frame
	// around Kristiine), else the tier's map size and reach. The blob under the car stays either way.
	const on = q.shadow > 0;
	if ( sun.castShadow !== on ) sun.castShadow = on;
	if ( on ) {

		const sz = q.shadow, ext = q.shadowExt;
		if ( sun.shadow.mapSize.x !== sz || sun.shadow.camera.right !== ext ) {

			if ( sun.shadow.map ) { sun.shadow.map.dispose(); sun.shadow.map = null; }
			sun.shadow.mapSize.set( sz, sz );
			Object.assign( sun.shadow.camera, { left: - ext, right: ext, top: ext, bottom: - ext, near: 50, far: 600 } );
			sun.shadow.camera.updateProjectionMatrix();

		}

	}

	// instanced things (trees, props) cast only in the full look; fix the ones tagged under another tier
	scene.traverse( o => { if ( o.userData.tgc ) o.castShadow = ! lite; } );
	world.setCardShadows( ! lite && on );
	shadowCache.dirty = true;
	telemetry.tier = q.id;

}

// Change the graphics tier while the game runs: by hand (settings) or by the governor ('down', 'up', 'back').
function setTier( v, why ) {

	v = Math.max( 0, Math.min( TIERS.length - 1, v ) );
	if ( v === S.detail ) return;
	S.detail = v;
	if ( why !== 'hand' ) store.set( 'gfxtier', v );
	applyDetail();
	MAX_PR = maxPR();
	setPR( Math.max( minPR(), Math.min( MAX_PR, pr ) ) );
	slowN = 0; adaptT = 0; adaptDt.length = 0;
	governor.settle();
	track( 'tier', String( v ), why, Math.round( fpsAvg ), 0 );
	if ( why !== 'hand' ) { toast( t( 'Graafika' ) + ': ' + t( TIER_NAMES[ v ] ) ); refreshUI(); }

}

// ---------- benchmark (src/bench.js; Martin, 15 Dec 2026: the game as a tech demo and a performance demo) ----------
// Sõida > Võistlused > Jõudlustest: a row per graphics level, the board of devices for that level, "Käivita test". The run
// locks the level (the governor's `auto` is off while bench.on), the resolution (frameStats) and takes the frame limit off;
// benchRestore puts the player's own settings back. The car is carried along the route by bench.drive in the loop; modes,
// the career, Kindlustuse riskihinnang and the telemetry's fps / dip events stand still meanwhile. The result goes to
// POST /api/bench (not from a software renderer, localhost or ?notrack) and into store 'bench' (the best per level).
const gpuShort = () => { let g = GPU; const m = /^ANGLE \((.*)\)$/.exec( g ); if ( m ) { const a = m[ 1 ].split( ',' ); g = ( a[ 1 ] || a[ 0 ] ).trim(); } return g.replace( /^ANGLE Metal Renderer:\s*/i, '' ).replace( /\(0x[0-9a-f]+\)/ig, '' ).replace( /\s+(Direct3D|D3D|OpenGL)\w*.*$/i, '' ).replace( /\s+/g, ' ' ).trim().slice( 0, 60 ) || 'GPU'; };
const benchDev = isTouch ? ( Math.min( screen.width, screen.height ) >= 700 ? 'tablet' : 'phone' ) : 'desktop';
const benchPid = () => { try { return localStorage.getItem( 'tsoit2.pid' ) || ''; } catch { return ''; } };
const benchQuiet = /[?&]notrack\b/.test( location.search ) || location.hostname === 'localhost' || location.hostname === '127.0.0.1' || guessTier( GPU, false ) === 0 && /swiftshader|llvmpipe|softpipe|software|basic render/i.test( GPU );
// the results kept on this device, per drive: the first drive's under the old names
const benchStore = ( k, rid ) => rid === 'sopruse' ? k : k + BENCH_ROUTES[ rid ].ver;
const benchKeyOf = ( tier, rid ) => 'bench:' + ( rid === 'city' ? 'c' : '' ) + tier;
function benchStart( tier, rid = bench.route ) {

	if ( ! started || bench.on || ! benchOpen() ) return;
	benchClose( true );
	if ( hub && hub.open ) closeResults();
	if ( paused ) setPaused( false );
	game.stop();
	benchKeep = { gfx: S.gfx, tier: S.detail, cam: S.cam };
	S.gfx = tier; governor.cap = 0; governor.trial = null; setTier( tier, 'hand' );
	S.cam = 0; // every device films it the same way: the chase camera
	pacer.setLimit( 0 );
	bench.begin( tier, rid );
	startGame( { bench: true } );
	game.goTo( bench.start.x, bench.start.z, bench.start.yaw, true );
	warmUp( scene ); // the level's own programs for what is loaded but out of view, as the loading screen does: they compiled on the run's frames (22 Dec 2026)
	track( 'bench', 'start', String( tier ) );

}

function benchRestore() {

	const k = benchKeep; benchKeep = null;
	if ( ! k ) return;
	S.gfx = k.gfx; S.cam = k.cam; pacer.setLimit( S.fps );
	setTier( k.gfx === 'auto' ? k.tier : k.gfx, 'hand' ); governor.settle( 6 );
	// the car stands where the run left it, on its wheels, as after a trip
	vehicle.place( vehicle.pos.x, vehicle.pos.z, vehicle.yaw, vehicle.pos.y + 1 ); bodyMotion.reset(); skids.lift(); last = performance.now();

}

function benchStop() {

	if ( ! bench.on ) return;
	const wasLoading = bench.state === 'load';
	bench.abort();
	if ( wasLoading ) { const k = benchKeep; benchKeep = null; if ( k ) { S.gfx = k.gfx; S.cam = k.cam; pacer.setLimit( S.fps ); setTier( k.gfx === 'auto' ? k.tier : k.gfx, 'hand' ); } }
	else benchRestore();
	track( 'bench', 'stop' );
	toast( t( 'Jõudlustest katkestatud' ), 2200 );

}

addEventListener( 'visibilitychange', () => { if ( document.visibilityState === 'hidden' ) benchStop(); } );

function benchDone( R ) {

	const size = renderer.getDrawingBufferSize( new THREE.Vector2() );
	benchRestore();
	// the run is over: back to the benchmark's page in the menu, the result card on top of it (Martin, 15 Dec 2026: the car
	// just stopped on the road and nothing said whether the test was done)
	const home = tier => { openMenu(); evKey = benchKeyOf( tier, bench.route ); showView( 'modes', { push: true, race: 'bench' } ); };
	if ( ! R ) { home( S.detail ); toast( t( 'Jõudlustest katkestatud' ), 2200 ); return; }
	try { benchResult( R, size ); } catch ( e ) { console.error( 'bench', e ); track( 'bench', 'err', String( e && e.message || e ).slice( 0, 120 ) ); home( R.tier ); toast( t( 'Tulemuse näitamine ebaõnnestus' ), 4000 ); }

}

function benchResult( R, size ) {

	R.w = Math.round( size.x ); R.h = Math.round( size.y ); R.hz = pacer.hz; R.gpuName = gpuShort(); R.dev = benchDev; R.car = S.car;
	R.fac = facades.summary( performance.now() - 100000 ); // the photo facades of the run: how late and how near they came in
	R.pts = benchPoints( R.avg, R.low, R.tier, R.w * R.h );
	track( 'bench', 'done', `t${R.tier} ${R.w}x${R.h}`, R.avg, R.low, `p${R.pts} p99:${R.p99} j${R.js} g${R.gpu} c${R.calls} k${Math.round( R.tris / 1000 )} s${R.stalls} hz${R.hz} ${R.gpuName}` );
	// the best per level stays on this device
	const B = store.get( benchStore( 'bench', R.route ), {} ), old = B[ R.tier ];
	R.best = ! old || old.ver !== R.ver || R.pts > old.pts;
	if ( R.best ) { B[ R.tier ] = { ver: R.ver, pts: R.pts, avg: R.avg, low: R.low, w: R.w, h: R.h, at: Date.now() }; store.set( benchStore( 'bench', R.route ), B ); }
	// the last run per level too: the page shows it even when the card is closed
	const L = store.get( benchStore( 'benchLast', R.route ), {} ); L[ R.tier ] = { ver: R.ver, pts: R.pts, avg: R.avg, low: R.low, w: R.w, h: R.h, gpu: R.gpuName, at: Date.now() }; store.set( benchStore( 'benchLast', R.route ), L );
	openMenu(); evKey = benchKeyOf( R.tier, R.route ); showView( 'modes', { push: true, race: 'bench' } );
	benchShow( R );
	if ( ! benchQuiet && devRobot ) account.benchSend( { pid: benchPid(), tier: R.tier, ver: R.ver, avg: R.avg, low: R.low, p99: R.p99, js: R.js, gpums: R.gpu, calls: R.calls, tris: R.tris, stalls: R.stalls, w: R.w, h: R.h, hz: R.hz, gpu: R.gpuName, dev: R.dev, car: R.car, hit: { sec: R.sec || undefined, pace: R.pace, n: R.hitN, s: R.hitS, why: R.why, hit: R.hit, loaf: R.loaf, cal: R.cal, progs: R.progs, warms: R.warms, fac: R.fac, tl: R.tl || undefined, hx: R.hx || undefined, links: R.links || undefined, lf: R.lf || undefined, idle: R.idle || undefined } } ).then( A => {

		if ( ! A || ! benchRes || benchRes.hidden ) return;
		benchRes.querySelector( '.br-place' ).textContent = A.rank ? `${t( 'Koht seadmete edetabelis' )}: ${A.rank}. / ${A.n} (${t( TIER_NAMES[ R.tier ] )})` : '';

	} );

}

// the result card: the points big, the four numbers that matter, the detail line, what to do next
function benchShow( R ) {

	if ( ! benchRes ) { benchRes = mkEl( 'div' ); benchRes.id = 'bench-res'; document.body.append( benchRes ); }
	const el = benchRes; el.innerHTML = ''; el.hidden = false;
	const card = mkEl( 'div', 'br-card' );
	card.append( mkEl( 'span', 'ui-label', t( 'Jõudlustest' ) + ' | ' + t( BENCH_ROUTES[ R.route ].name ) ) );
	const big = mkEl( 'div', 'br-big' ); big.append( mkEl( 'b', '', fmtPts( R.pts ).replace( ' p', '' ) ), mkEl( 'span', '', t( 'punkti' ) + ( R.best ? ' | ' + t( 'Sinu parim' ) : '' ) ) ); card.append( big );
	const row = mkEl( 'div', 'br-row' );
	for ( const [ v, l ] of [ [ R.avg.toFixed( 0 ), t( 'Keskmine FPS' ) ], [ R.low.toFixed( 0 ), '1% low' ], [ t( TIER_NAMES[ R.tier ] ), t( 'Level' ) ], [ `${R.w} × ${R.h}`, t( 'Eraldusvõime' ) ] ] ) { const d = mkEl( 'div' ); d.append( mkEl( 'b', '', v ), mkEl( 'small', '', l ) ); row.append( d ); }
	card.append( row );
	const det = [ R.gpuName, `${R.hz} Hz`, `${t( 'kaadri JS' )} ${R.js} ms`, R.gpu ? `GPU ${R.gpu} ms` : '', `${R.calls} ${t( 'joonistuskäsku' )}`, `${Math.round( R.tris / 1000 )}k ${t( 'kolmnurka' )}`, `${R.stalls} ${t( 'pikka kaadrit' )}` ].filter( Boolean );
	card.append( mkEl( 'p', 'br-det', det.join( ' | ' ) ) );
	// the hitches and what they were (bench.js `frame`): the three biggest causes by the ms they cost
	if ( R.hitN ) { const N = { gpu: 'videokaart', idle: 'laadimine', stream: 'laadimine', render: 'joonistamine', reveal: 'uued majad', gc: 'mälukoristus', '?': 'brauser', physics: 'füüsika', hud: 'HUD' }; card.append( mkEl( 'p', 'br-det', `${t( 'Nõkse' )} ${R.hitN} (${t( 'varjukaardi kaadris' )} ${R.hitS}): ` + Object.entries( R.why ).slice( 0, 3 ).map( ( [ k, v ] ) => `${t( N[ k ] || k )} ${v} ms` ).join( ', ' ) ) ); }
	// The run second by second (bench-probe.js; Martin, 25 Dec 2026: the average was high and the picture still stopped): frames drawn each
	// second as the grey line, every second with a gap over 50 ms as a red bar as tall as its longest gap, and under it what each stop was.
	if ( R.tl && R.tl.f.length > 5 ) {

		const f = R.tl.f, w = R.tl.w, n = f.length, hx = R.hx || [], L = R.links || [];
		const over = hx.filter( h => h[ 1 ] > 50 ), long = hx.reduce( ( m, h ) => Math.max( m, h[ 1 ] ), 0 );
		card.append( mkEl( 'p', 'br-det br-hx', `${t( 'Katkumisi üle 50 ms' )}: ${over.length} | ${t( 'üle 100 ms' )}: ${hx.filter( h => h[ 1 ] > 100 ).length} | ${t( 'pikim' )} ${long} ms` ) );
		const cv = mkEl( 'canvas', 'br-tl' ); cv.width = 920; cv.height = 150; card.append( cv );
		const c = cv.getContext( '2d' ), W = cv.width, H = cv.height, top = Math.max( 30, ...f ), ms = Math.max( 200, ...w ), x = i => 4 + i * ( W - 8 ) / Math.max( 1, n - 1 );
		c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect( 0, 0, W, H );
		if ( R.sec && BENCH_ROUTES[ R.route ].sec ) { c.fillStyle = 'rgba(255,255,255,.35)'; c.font = '11px sans-serif'; let from = 0; for ( const q of BENCH_ROUTES[ R.route ].sec ) { const X = x( from / 36 ); from = q[ 1 ]; c.fillRect( X, 0, 1, H ); c.fillText( q[ 0 ], X + 4, 12 ); } }
		c.fillStyle = '#e0442e'; for ( let i = 0; i < n; i ++ ) if ( w[ i ] > 50 ) { const h = Math.max( 4, ( H - 22 ) * Math.min( 1, w[ i ] / ms ) ); c.fillRect( x( i ) - 1.5, H - h, 3, h ); }
		c.strokeStyle = '#9fb4c8'; c.lineWidth = 1.5; c.beginPath(); for ( let i = 0; i < n; i ++ ) { const y = H - 4 - ( H - 26 ) * f[ i ] / top; if ( i ) c.lineTo( x( i ), y ); else c.moveTo( x( i ), y ); } c.stroke();
		c.fillStyle = 'rgba(255,255,255,.6)'; c.fillText( Math.round( top ) + ' FPS', W - 60, 26 ); c.fillStyle = '#e0442e'; c.fillText( Math.round( ms ) + ' ms', W - 60, 40 );
		// what each of the longest stops was
		const why = h => h[ 8 ] && h[ 8 ].length ? t( 'shader kaadri sees' ) + ': ' + h[ 8 ].map( i => L[ i ] ? L[ i ][ 2 ] : '?' ).join( ', ' )
			: h[ 10 ] ? t( 'laadimise tükk' ) + ': ' + String( h[ 10 ] ).replace( /\(?assets\/[\w.-]+:1:/g, '(' ).slice( 0, 90 )
			: h[ 9 ] && h[ 2 ] < h[ 1 ] * 0.5 ? t( 'uue asja esimene joonistus' ) + ': ' + h[ 9 ].slice( 0, 2 ).join( ', ' )
			: h[ 7 ] ? `${t( 'mälukoristus' )} ${h[ 7 ]} MB`
			: h[ 2 ] > h[ 1 ] * 0.5 ? `${t( 'mängu kood' )} (${h[ 3 ] || 'js'})`
			: h[ 5 ] + h[ 6 ] > 6 ? `${t( 'üleslaadimine videokaardile' )} ${Math.round( h[ 5 ] + h[ 6 ] )} MB`
			: t( 'brauser või videokaart, mängu koodist väljas' );
		const tb = mkEl( 'div', 'br-sec br-hxt' ); for ( const h of [ t( 'Sekund' ), 'ms', t( 'Mis see oli' ) ] ) tb.append( mkEl( 'small', '', h ) );
		for ( const h of hx.slice().sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 10 ) ) tb.append( mkEl( 'b', '', String( h[ 0 ] ) ), mkEl( 'span', '', String( h[ 1 ] ) ), mkEl( 'span', 'why', why( h ) + ( h[ 4 ] ? ' [' + h[ 4 ] + ']' : '' ) ) );
		if ( hx.length ) card.append( tb );

	}
	// a long drive's stretches: where it was slow has a name (bench.js `sec`)
	if ( R.sec ) { const tb = mkEl( 'div', 'br-sec' ); for ( const h of [ t( 'Lõik' ), 'FPS', '1% low', t( 'pikim kaader' ), t( 'joonistuskäsku' ) ] ) tb.append( mkEl( 'small', '', h ) ); for ( const q of R.sec ) { if ( ! q[ 1 ] ) continue; const lo = Math.min( ...R.sec.filter( x => x[ 1 ] ).map( x => x[ 2 ] ) ); tb.append( mkEl( 'span', '', q[ 0 ] ), mkEl( 'b', '', q[ 1 ].toFixed( 0 ) ), mkEl( 'b', q[ 2 ] === lo ? 'worst' : '', q[ 2 ].toFixed( 0 ) ), mkEl( 'span', '', q[ 3 ] + ' ms' ), mkEl( 'span', '', String( q[ 4 ] ) ) ); } card.append( tb ); }
	// a screen that could not show more: say so (the frame rate hit the refresh rate, the device has room left)
	if ( R.avg > R.hz * 0.97 ) card.append( mkEl( 'p', 'br-note', t( 'Kaadrisagedus jõudis ekraani värskendussageduseni. Proovi kõrgemat levelit.' ) ) );
	card.append( mkEl( 'p', 'br-place', benchQuiet || ! devRobot ? t( 'Seda tulemust edetabelisse ei saadeta.' ) : '' ) );
	const btns = mkEl( 'div', 'br-btns' );
	const btn = ( txt, fn, cls ) => { const b = mkEl( 'button', 'ui-btn nav' + ( cls || '' ), txt ); b.onclick = fn; btns.append( b ); return b; };
	const first = btn( t( 'Vaata edetabelit' ), () => { benchClose(); openBench( R.tier, R.route ); }, ' primary' );
	btn( t( 'Uuesti' ), () => { benchClose(); benchStart( R.tier, R.route ); } );
	btn( t( 'Kopeeri tulemus' ), () => { const txt = `Tallinn Racing ${t( 'Jõudlustest' )}: ${fmtPts( R.pts )} | ${R.avg.toFixed( 0 )} FPS (1% low ${R.low.toFixed( 0 )}) | ${t( TIER_NAMES[ R.tier ] )}, ${R.w}×${R.h} | ${R.gpuName} | ${R.route === 'city' ? t( 'Läbi linna' ) + ( R.sec ? ': ' + R.sec.filter( q => q[ 1 ] ).map( q => `${q[ 0 ]} ${q[ 1 ].toFixed( 0 )}/${q[ 2 ].toFixed( 0 )}` ).join( ', ' ) : '' ) : 'Sõpruse pst'} | https://tallinn.racing/?bench=1`; ( navigator.clipboard ? navigator.clipboard.writeText( txt ) : Promise.reject() ).then( () => toast( t( 'Tulemus kopeeritud' ) ) ).catch( () => toast( txt, 6000 ) ); } );
	btn( t( 'Sulge' ), () => benchClose() );
	card.append( btns ); el.append( card );
	keys.clear(); rumbleStop(); // over the menu: nothing to pause
	if ( document.pointerLockElement ) document.exitPointerLock();
	focusOn( first );

}

function benchClose() {

	if ( ! benchRes || benchRes.hidden ) return;
	benchRes.hidden = true;
	last = performance.now();
	if ( inMenu && menuView === 'modes' ) { const f = document.querySelector( '#ev-list .ev[aria-selected="true"], #ev-list .ev' ); if ( f ) focusOn( f ); }

}

// the page's detail: the route on the map, the points, the board of devices for the level and your own result on it
let benchDevF = '';
function openBench( tier, rid = 'sopruse' ) {

	bench.setRoute( rid ); const city = rid === 'city';
	const B = store.get( benchStore( 'bench', rid ), {} ), mine = B[ tier ] && B[ tier ].ver === bench.ver ? B[ tier ] : null;
	const L = store.get( benchStore( 'benchLast', rid ), {} ), last = L[ tier ] && L[ tier ].ver === bench.ver ? L[ tier ] : null;
	const R0 = bench.line, a = EN_( R0[ 0 ], R0[ 1 ] ), z = EN_( R0[ R0.length - 2 ], R0[ R0.length - 1 ] ), route = [];
	for ( let i = 0; i < R0.length; i += 2 ) route.push( ...EN_( R0[ i ], R0[ i + 1 ] ) );
	const o = { k: null, kind: t( 'Jõudlustest' ), title: t( 'Seadmete edetabel' ) + ' | ' + t( TIER_NAMES[ tier ] ),
		text: t( city ? 'Auto sõidab ise: 4 minutit 50 sekundit Pirita teelt mere äärest läbi sadama ja kesklinna Kristiinesse ja Sõpruse puiesteele, kuni 130 km/h\nTulemus näitab iga lõigu kaadrisagedust eraldi\nLevel ja eraldusvõime on testi ajaks lukus, kaadrilimiit on maas\nSulge teised kaardid ja programmid, sülearvuti pane laadima' : 'Auto sõidab ise: 90 sekundit Kristiinest mööda Sõpruse puiesteed Mustamäele, kuni 130 km/h\nLevel ja eraldusvõime on testi ajaks lukus, kaadrilimiit on maas\nPunktid: FPS × leveli kaal × pikslite hulk\nSulge teised kaardid ja programmid, sülearvuti pane laadima' ),
		stats: last ? [ [ fmtPts( last.pts ), t( 'Viimane tulemus' ) ], [ last.avg.toFixed( 0 ), t( 'Keskmine FPS' ) ], [ last.low.toFixed( 0 ), '1% low' ] ] : mine ? [ [ fmtPts( mine.pts ), t( 'Sinu parim' ) ], [ mine.avg.toFixed( 0 ), t( 'Keskmine FPS' ) ], [ mine.low.toFixed( 0 ), '1% low' ] ] : [ [ city ? '4:50' : '1:30', t( 'kestus' ) ], [ city ? '10,3 km' : '3,1 km', t( 'pikkus' ) ], [ t( TIER_NAMES[ tier ] ), t( 'Level' ) ] ],
		route, marks: [ { E: a[ 0 ], N: a[ 1 ], color: '#3ecf6a', label: t( 'START' ), r: 9, pulse: true }, { E: z[ 0 ], N: z[ 1 ], color: '#e0442e', label: t( 'FINIŠ' ), r: 8 } ],
		cta: t( 'Käivita test' ), go: () => benchStart( tier, rid ),
		table: ( tab, side, filt ) => benchBoard( tab, side, filt, tier ) };
	openIntro( o );
	// the page may not be laid out yet when the detail is filled (the map's canvas has no size): fit the route again a frame later
	requestAnimationFrame( () => { if ( intro === o ) introMap.fit( route, 1.6 ); } );

}

let benchGen = 0;
async function benchBoard( tab, side, filt, tier ) {

	const gen = ++ benchGen;
	filt.innerHTML = '';
	for ( const [ k, name ] of [ [ '', 'Kõik seadmed' ], [ 'desktop', 'Arvutid' ], [ 'phone', 'Telefonid' ] ] ) { const c = mkEl( 'button', 'chip nav', t( name ) ); c.setAttribute( 'aria-pressed', k === benchDevF ); c.onclick = () => { benchDevF = k; benchBoard( tab, side, filt, tier ); }; filt.append( c ); }
	tab.innerHTML = ''; side.innerHTML = '';
	tab.append( mkEl( 'div', 'lbnote', t( 'Laen edetabelit…' ) ) );
	const G = await account.benchBoard( tier, bench.ver, benchDevF, benchPid() );
	if ( gen !== benchGen ) return;
	tab.innerHTML = '';
	if ( ! G ) { tab.append( mkEl( 'div', 'lbnote', t( 'Edetabelit ei saanud laadida. Proovi hiljem uuesti.' ) ) ); return; }
	const sheet = mkEl( 'div', 'lbtab bntab' ); tab.append( sheet );
	const head = mkEl( 'div', 'lbtab-h' );
	[ '#', t( 'Seade' ), t( 'Ekraan' ), 'FPS', '1% low', t( 'Punktid' ) ].forEach( ( h, i ) => head.append( mkEl( 'span', 'h' + i, h ) ) );
	sheet.append( head );
	if ( ! G.rows.length ) sheet.append( mkEl( 'div', 'lbnote', t( 'Sellel levelil pole veel ühtegi tulemust. Ole esimene.' ) ) );
	const DEVN = { desktop: 'Arvuti', phone: 'Telefon', tablet: 'Tahvel' };
	for ( const r of G.rows ) {

		const b = mkEl( 'div', 'lbr' + ( r.mine ? ' mine' : '' ) + ( r.rank <= 3 ? ' p' + r.rank : '' ) );
		const nm = mkEl( 'b', '', r.gpu ); nm.append( mkEl( 'small', 'bn-sub', ( r.username || t( 'Külaline' ) ) + ', ' + t( DEVN[ r.dev ] || 'Arvuti' ) ) );
		b.append( mkEl( 'i', '', r.rank ), nm, mkEl( 'span', '', `${r.w}×${r.h}` ), mkEl( 'u', '', Math.round( r.avg ) ), mkEl( 'u', '', Math.round( r.low ) ), mkEl( 'em', '', fmtPts( r.pts ).replace( ' p', '' ) ) );
		sheet.append( b );

	}

	// Your own runs of this drive, every one, newest first (Martin, 24 Dec 2026: "mul pole õrna aimu, kas see skoor on hea või halb, ja kõik mu
	// eelmised testid, ma siin edetabelis ei näe neid"). All his devices and levels, this level's first; each row says how it stands to the run before
	// it on the same device and level.
	account.benchRuns( bench.ver, benchPid() ).then( H => {

		if ( gen !== benchGen || ! H || ! H.runs.length ) return;
		const prev = new Map(), runs = H.runs.slice().reverse(); // oldest first, to find each run's predecessor
		for ( const r of runs ) { const k = r.pid + ':' + r.tier; r.prev = prev.get( k ) || null; prev.set( k, r ); }
		runs.reverse(); runs.sort( ( a, b ) => ( a.tier === tier ? 0 : 1 ) - ( b.tier === tier ? 0 : 1 ) || b.at - a.at );
		tab.append( mkEl( 'div', 'bn-h ui-label', t( 'Sinu sõidud' ) + ' | ' + runs.length ) );
		const sh = mkEl( 'div', 'lbtab bntab bnruns' ), hd = mkEl( 'div', 'lbtab-h' ); tab.append( sh );
		[ '', t( 'Sõit' ), t( 'p99 | üle 100 ms' ), 'FPS', '1% low', t( 'Punktid' ) ].forEach( ( h, i ) => hd.append( mkEl( 'span', 'h' + i, h ) ) ); sh.append( hd );
		const two = n => String( n ).padStart( 2, '0' );
		for ( const r of runs ) {

			const d = new Date( r.at ), when = `${two( d.getDate() )}.${two( d.getMonth() + 1 )} ${two( d.getHours() )}:${two( d.getMinutes() )}`;
			const k = r.prev ? Math.round( ( r.pts / r.prev.pts - 1 ) * 100 ) : null;
			const b = mkEl( 'div', 'lbr' + ( r.tier === tier ? ' mine' : '' ) );
			const nm = mkEl( 'b', '', when + ' | ' + t( TIER_NAMES[ r.tier ] ) );
			nm.append( mkEl( 'small', 'bn-sub', `${r.gpu.replace( /^(NVIDIA GeForce |Intel\(R\) |AMD )/, '' ).slice( 0, 28 )} | ${r.w}×${r.h}` + ( k === null ? '' : ' | ' + ( k > 0 ? '+' : '' ) + k + ' % ' + t( 'eelmisest' ) ) ) );
			b.append( mkEl( 'i', k === null || ! k ? '' : k > 0 ? 'up' : 'dn', k === null || ! k ? '–' : k > 0 ? '▲' : '▼' ), nm,
				mkEl( 'span', '', ( r.p99 == null ? '–' : r.p99.toFixed( 1 ) + ' ms' ) + ' | ' + ( r.stalls == null ? '–' : r.stalls ) ),
				mkEl( 'u', '', Math.round( r.avg ) ), mkEl( 'u', '', Math.round( r.low ) ), mkEl( 'em', '', fmtPts( r.pts ).replace( ' p', '' ) ) );
			sh.append( b );

		}

	} );

	const card = mkEl( 'div', 'lbme ui-tile' );
	card.append( mkEl( 'span', 'ui-label', t( 'Sinu seade' ) + ' | ' + t( TIER_NAMES[ tier ] ) ) );
	const big = mkEl( 'div', 'big' ); big.append( mkEl( 'b', '', G.me ? G.me.rank + '.' : '–' ), mkEl( 'span', '', G.me ? fmtPts( G.me.pts ) : `${G.n} ${t( 'seadet' )}` ) ); card.append( big );
	card.append( mkEl( 'p', '', G.me ? `${gpuShort()} | ${G.n} ${t( 'seadet sellel levelil' )}` : t( 'Käivita test ja vaata, kuhu sinu seade teiste seas jääb.' ) ) );
	const a = mkEl( 'button', 'ui-btn nav', t( 'Kopeeri testi link' ) );
	a.onclick = () => { const u = 'https://tallinn.racing/?bench=1'; ( navigator.clipboard ? navigator.clipboard.writeText( u ) : Promise.reject() ).then( () => toast( t( 'Link kopeeritud' ) ) ).catch( () => toast( u ) ); };
	card.append( a ); side.append( card );

}

const governor = new Governor( {
	get: () => S.detail, set: setTier, store,
	// cpu: the GPU's clock says the frame is not slow because of the pixels, so lowering the resolution cannot help
	pr: () => ( { pr, min: minPR(), max: MAX_PR, cpu: gpuTimer.ok && ! gpuBound } ),
	auto: () => S.gfx === 'auto' && ! bench.on,
	calm: () => ! game.run,
	top: isTouch ? 2 : 4,
	floor: isTouch ? 0 : Math.max( 0, guessTier( GPU, isTouch ) - 1 ),
	onCap: f => track( 'tier', 'cap' + f, GPU.slice( 0, 60 ), Math.round( fpsAvg ), 0 ),
} );

// the city loads behind the loading screen; the menu then shows the car parked where the last drive began
async function boot() {

	applyLang();
	applyDetail();
	applyTune();
	// music starts with the page when the browser allows it; otherwise the loading screen waits for the first key press
	audio.unlock();
	loadScreen.progress( 0.2 );
	const data = game.load(); // (beside the world's data, not after it)
	try { await world.init(); } catch ( e ) { loadScreen.progress( 0, t( 'Oih! Linna andmeid ei saanud laadida.' ) ); return; }
	world.treesReady.then( () => cardSetup( TIERS[ S.detail ] ) );
	loadScreen.progress( 0.8 );
	await data;
	// Tallinn Airport park: the cone course joins the circuits, the south apron is a drift zone
	if ( game.data ) {

		// Tabasalu karting circuit: the circuit joins the list (with the other circuits, ahead of the gymkhana courses), the kerbs, cones and the paddock are built when you get near
		// (Lauluväljaku ring was taken out of the game on 11 Dec 2026: the grounds stay, the circuit and its gantry, tyres and flags are gone)
		game.data.tracks.push( tabasalu.track(), ...KARTS.map( k => k.track() ) );
		game.data.tracks.push( ...gymkhanaTracks( ( x, z ) => world.height( x, z ) ), ...sadamTracks( ( x, z ) => world.height( x, z ) ), ...bussiparkTracks( ( x, z ) => world.height( x, z ) ), ...trolliTracks( ( x, z ) => world.height( x, z ) ), ...kristiineTracks(), ...kopliTracks( ( x, z ) => world.height( x, z ) ), ...iceTracks( ( x, z ) => world.height( x, z ) ), ...stuntTracks( ( x, z ) => world.height( x, z ) ), ...towerTracks() );
		// the hand-set points of interest: viewpoints, sprints, TLN tokens and the drift areas (src/poi.js; the map's round
		// drift zones, the airport's and the car meet's are gone since 6 Dec 2026)
		applyPoi( game.data );
		game.setupPoi();
		game.refreshZones();

	}

	// a cone down in a vigursõit run: one second, shown big (Martin, 13 Dec 2026: it must be plain that the cone cost a second)
	airport.onCone = () => { const r = game.run; if ( r && r.T && r.T.gym && r.state === 'run' ) { r.t += 1; r.cones = ( r.cones || 0 ) + 1; game.pop( '+1 s', 'pen', 1.5, t( 'KOONUS' ) + ( r.cones > 1 ? ` | ${t( 'kokku' )} +${r.cones} s` : '' ) ); audio.clack && audio.clack( 1 ); } };
	vanasadam.onCone = airport.onCone;
	bussipark.onCone = airport.onCone; trollipark.onCone = airport.onCone;
	kristiine.onCone = airport.onCone;
	kopli.onCone = airport.onCone; for ( const p of icePads ) p.onCone = airport.onCone;
	game.onGymStart = () => { airport.resetCones(); vanasadam.resetCones(); bussipark.resetCones(); trollipark.resetCones(); kristiine.resetCones(); kopli.resetCones(); for ( const p of icePads ) p.resetCones(); };
	syncRecords();
	started = true;
	if ( inMenu && menuView === 'home' ) hub.home(); // the tiles need the tracks, which have just arrived
	openDare();
	// polt.fyi's "Alusta esimest vahetust" (https://tallinn.racing/?polt=1): Sõida opens on Polt's page
	// ?bench=1 opens the benchmark's page, for the account that may see it (the answer of devCheck comes a moment after the start)
	if ( new URLSearchParams( location.search ).has( 'bench' ) ) { history.replaceState( null, '', location.pathname ); account.devOk().then( ok => { if ( ( ok || benchOpen() ) && inMenu ) { devRobot = devRobot || ok; showView( 'modes', { push: true, race: 'bench' } ); } } ); }
	if ( new URLSearchParams( location.search ).has( 'polt' ) ) { history.replaceState( null, '', location.pathname ); track( 'polt-link', document.referrer ? new URL( document.referrer ).hostname : '' ); evCat = 'polt'; store.set( 'evcat', 'polt' ); showView( 'modes', { push: true, race: 'polt' } ); }
	// the menu opens now; the city round the car comes behind it (menuWork)
	cityWall( true );
	loaded();
	goPlace( - 1 ); // where the player left off; a new player: Kristiine
	last = performance.now();

}

function startGame( o = {} ) {

	if ( ! started ) return;
	garageFromDrive = false;
	syncCar();
	audio.unlock();
	// the song playing in the menu plays on into the drive (Martin, 9 Dec 2026: no new song when a drive starts)
	if ( ! o.bench ) track( 'drive', S.car, presetOf( S.aid ), o.resume ? 'garage' : S.place < 0 ? 'last' : S.place );
	// the first drive of a new player is the onboarding (career.js); a third visit without an account gets the account card
	if ( ! o.bench ) {

		career.startOnboarding( isNewPlayer() && xp.total === 0 && ! store.get( 'played', false ) );
		if ( career.sess >= 3 ) setTimeout( () => career.askAccount( 'session' ), 90000 );
		store.set( 'played', true );

	}
	// the first drive: the rest of the city, its shaders and first frames behind the loading screen, unless what was started is a trip itself
	if ( ! city.ready ) {

		city.ready = true; city.press = performance.now();
		cityWall( false );
		// (the car's own place still loading behind the menu: the same trip goes on, now with its screen)
		if ( ! o.bench ) queueMicrotask( () => {

			if ( inMenu || spawning && ! spawning.bg ) return;
			if ( spawning ) { spawning.bg = false; spawning.t = 0; travelShow(); } else { keepYaw = vehicle.yaw; const y = vehicle.pos.y + 1; spawnAt( vehicle.pos.clone(), true ); spawning.yRef = y; } // (yRef: on the level it stands on)
			spawning.whole = true;

		} );

	}

	inMenu = false;
	document.body.classList.remove( 'sub', 'detail-open', 'st-drive', 'st-ctrl', ...VIEWS.map( n => 'view-' + n ) );
	menuView = 'home'; intro = null;
	$( 'menu' ).style.display = 'none';
	$( 'hud' ).style.display = 'block';
	if ( isTouch ) $( 'touch' ).style.display = 'block';
	placeWidgets();
	warmOverview( ...Object.values( worldToEN( 0, 0 ) ), BOUNDARY + 1500 );
	vehicle.setAssist( S.aid );
	orbit.yaw = 0; orbit.pitch = 0;
	last = performance.now();
	if ( ! o.bench ) ctlHint();

}

// the new buttons on the first drives (11 Dec 2026): nitro, wheelspin, where the controls page is. Three drives, 9 s each,
// a few seconds after the start so it does not sit on top of the onboarding's first words
let ctlHintT = 0;
function ctlHint() {

	const n = store.get( 'ctlhint', 0 );
	if ( n >= 3 || isTouch ) return;
	store.set( 'ctlhint', n + 1 );
	clearTimeout( ctlHintT );
	ctlHintT = setTimeout( () => {

		const el = $( 'ctlhint' ), kind = CTL.padKind( padLast );
		const k = id => padSeen ? CTL.padNameOf( id, kind ) : t( CTL.keyName( CTL.keyOf( id ).find( Boolean ) || '' ) ) || '—';
		el.innerHTML = [ `<kbd>${k( 'nitro' )}</kbd> ${t( 'nitro' )}`, `<kbd>${k( 'spin' )}</kbd> ${t( 'rattad lahti' )}`, `<kbd>${k( 'clutch' )}</kbd> ${t( 'sidur' )}`,
			padSeen ? `<kbd>${CTL.padNameOf( 'pause', kind )}</kbd> › ${t( 'Kontroller' )}` : `<kbd>F1</kbd> ${t( 'kõik nupud' )}` ].join( ' | ' );
		el.classList.add( 'on' );
		ctlHintT = setTimeout( () => el.classList.remove( 'on' ), 9000 );

	}, 4000 );

}

$( 'go' ).onclick = () => startGame();

// ---------- loop ----------
let last = performance.now();
let chunkT = 0, shadowT = 0, lastBang = false, teleT = - 1e9;
const EDGE = {}; // where the car stands against the border of the play area
let menuFrames = 0, chunkPhase = 0, fastMs = 8; // which streamer updates this frame; the shortest recent frame (about the screen's refresh)
const _side = new THREE.Vector3();
const IDLE_IN = { throttle: 0, brake: 0, steer: 0, handbrake: true, park: true }; // parked in the menu: all four wheels held
// Where a long frame went (7 Dec 2026: Martin's game stood still for minutes after a trip across the map and nothing in
// the telemetry said where). The loop marks its stages; a frame over 1.5 s, or a gap that long between two frames,
// sends one `stall` event: a = the slowest stage and its ms (or `gap`), b = seconds since the last trip, the graphics
// tier, geometries / textures / programs on the card, jobs waiting, JS heap in MB; n = the ms, v = minutes driven.
// At most eight a session. Nothing is sent for time the page was hidden.
const stall = { at: 0, name: '', worst: '', ms: 0, n: 0, end: 0, hid: false };
let frameT0 = 0, lastFrameJS = 0;
addEventListener( 'visibilitychange', () => { stall.hid = true; } );
// Where an ordinary drawn frame's JS goes (11 Dec 2026: 45..52 FPS at speed with the GPU at 6..8 ms, and nothing said
// which stage grew): ms per stage summed over drawn frames, sent with the minute's fps event as ' j<median frame JS>
// <stage><avg ms>' for the three biggest stages, the loading done between frames per drawn frame ('i' ms) and how often
// it ran past the next frame's start ('o').
const SPENT = { n: 0, js: [], st: {} };
const BF = { on: false, cal: 0, st: {}, idle0: 0, idle1: 0, sh0: 0, w0: 0, l0: 0, sh: 0, warm: 0, lets: 0, heap: 0 }; // one frame's account while the benchmark runs
window.__spent = SPENT; // (test tools)
function spentLine() {

	const S = SPENT; if ( ! S.n ) return null;
	S.js.sort( ( a, b ) => a - b );
	const top = Object.entries( S.st ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 5 ).map( ( [ k, v ] ) => k.slice( 0, 3 ) + ( v / S.n ).toFixed( 1 ) ).join( ' ' );
	const out = [ 'j' + S.js[ S.js.length >> 1 ].toFixed( 1 ) + ' i' + ( idleStats.ms / S.n ).toFixed( 1 ) + ' o' + idleStats.late, top ];
	S.n = 0; S.js.length = 0; S.st = {}; idleStats.ms = 0; idleStats.late = 0;
	return out;

}
// A drop in the frame rate, caught where it happens (14 Dec 2026, Martin: 34 FPS out of nowhere by Tulika / Sõle on a Polt
// shift; the minute's fps / fpsx events said how slow and which stage, not where or what was loaded). Five seconds of
// driving under 80 % of the rate aimed for send one event, at most six a session and a minute apart:
//   dip   a = '<x>,<z> <km/h> <mode>'  b = 'j<frame JS avg> g<GPU ms> p<pacer> t<tier> c<draw calls> k<triangles, thousands>'
//   c (blob10) = '<five biggest stages, as fpsx> | q<reveal queue> h<held for shaders> w<compiling> W<compiles started>
//         r<let in with a changed key> s<streamed chunks> m<meshes in the scene> g<geometries> x<textures> p<programs>
//         H<heap MB> T<s since the last trip>'   (W, r count since the session's previous dip)
//   n = the FPS of those five seconds, v = minutes driven. Until 14 Dec 2026 midday the second half went as its own `dipx`.
// x, z are world metres: L-EST97 E = x + 542000, N = 6589000 - z.
const DIP = { t: 0, f: 0, n: 0, js: 0, st: {}, sent: 0, cool: 0 };
function dipFrame( dt, on ) {

	const D = DIP;
	D.cool -= dt;
	if ( ! on || performance.now() - teleT < 8000 || document.visibilityState !== 'visible' ) { D.t = 0; D.f = 0; D.n = 0; D.js = 0; D.st = {}; return; }
	D.t += dt; D.f ++;
	if ( D.t < 5 ) return;
	const fps = D.f / D.t, want = governor.cap || 60;
	if ( fps < want * 0.8 && D.cool <= 0 && D.sent < 6 && D.n ) {

		D.sent ++; D.cool = 60;
		try {

			const p = vehicle.pos, R = game.run, mode = R ? R.type : career.courier ? 'polt' : career.pickup ? 'polt-pickup' : 'free';
			const top = Object.entries( D.st ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 5 ).map( ( [ k, v ] ) => k.slice( 0, 3 ) + ( v / D.n ).toFixed( 1 ) ).join( ' ' );
			const I = renderer.info, m = I.memory, heap = performance.memory ? Math.round( performance.memory.usedJSHeapSize / 1e6 ) : 0;
			let meshes = 0, chunks = 0; scene.traverse( o => { if ( o.isMesh ) meshes ++; } ); for ( const g of STREAMED ) chunks += g.children.length;
			const rs = revealStats();
			const mins = Math.round( telemetry.drive.secs / 60 );
			// one data point: the dataset is sampled, and of the first pair (14 Dec 2026) only `dipx` arrived
			const x = `${top} | q${rs[ 0 ]} h${rs[ 1 ]} w${rs[ 2 ]} W${rs[ 3 ]} r${rs[ 4 ]} s${chunks} m${meshes} g${m.geometries} x${m.textures} p${I.programs ? I.programs.length : 0} H${heap} T${Math.min( 9999, Math.round( ( performance.now() - teleT ) / 1000 ) )}`;
			track( 'dip', `${Math.round( p.x )},${Math.round( p.z )} ${Math.round( Math.abs( vehicle.speed ) * 3.6 )} ${mode}`,
				`j${( D.js / D.n ).toFixed( 1 )}${gpuTimer.ok ? ' g' + gpuTimer.median().toFixed( 1 ) : ''} p${Math.round( pacer.fps )} t${S.detail} c${drawn.calls} k${Math.round( drawn.tris / 1000 )}`, Math.round( fps ), mins, x );
			console.warn( 'dip', Math.round( fps ) + ' FPS', top );

		} catch { /* never break the game for a measurement */ }

	}

	D.t = 0; D.f = 0; D.n = 0; D.js = 0; D.st = {};

}

function stage( name ) {

	const now = performance.now();
	if ( stall.name && frameT0 ) { SPENT.st[ stall.name ] = ( SPENT.st[ stall.name ] || 0 ) + now - stall.at; DIP.st[ stall.name ] = ( DIP.st[ stall.name ] || 0 ) + now - stall.at; if ( BF.on ) BF.st[ stall.name ] = ( BF.st[ stall.name ] || 0 ) + now - stall.at; }
	if ( stall.name && now - stall.at > stall.ms ) { stall.ms = now - stall.at; stall.worst = stall.name; }
	stall.name = name; stall.at = now;

}

function stallReport( kind, ms ) {

	if ( stall.n ++ >= 8 ) return;
	const m = renderer.info.memory, heap = performance.memory ? Math.round( performance.memory.usedJSHeapSize / 1e6 ) : 0;
	const ctx = `${Math.min( 9999, Math.round( ( performance.now() - teleT ) / 1000 ) )}s t${S.detail} g${m.geometries} x${m.textures} p${renderer.info.programs ? renderer.info.programs.length : 0} j${world.jobs.length} h${heap}`;
	track( 'stall', kind, ctx, Math.round( ms ), Math.round( telemetry.drive.secs / 60 ) );
	console.warn( 'stall', kind, Math.round( ms ) + ' ms', ctx );

}

let VR_NOW = - 1;
function loop( now ) {

	if ( ! ( vr && vr.on && now === VR_NOW ) ) requestAnimationFrame( loop );
	if ( vr && vr.on && now !== VR_NOW ) return; // the headset's own clock runs the game (vr.js)
	{

		const t = performance.now();
		if ( started && ! stall.hid && document.visibilityState === 'visible' ) {

			if ( stall.end && t - stall.end + stall.ms > 250 ) { gapSeen.ms = t - stall.end + stall.ms; gapSeen.at = t; }
			if ( stall.end && stall.ms > 1500 ) stallReport( stall.worst + ':' + Math.round( stall.ms ), stall.ms );
			else if ( stall.end && t - stall.end > 1500 ) stallReport( 'gap', t - stall.end );

		}

		stall.hid = false; stall.ms = 0; stall.worst = ''; stall.name = ''; stall.end = 0;

	}

	try { frame( now ); } finally {

		stage( '' ); stall.end = performance.now();
		// what the drawn frame cost: the longer of its JS and the GPU's time (the pacer picks the rate by it)
		if ( frameT0 ) {

			const work = Math.max( stall.end - frameT0, gpuTimer.last );
			pacer.cost( work );
			// the load ladder judges the same number against the 60 FPS frame (not while a trip loads, in the menu or the benchmark)
			// (without the GPU's clock the ladder goes by the window's pace as well: src/ladder.js `blind`)
			const gap = stall.end - ladT; ladT = stall.end;
			ladder.frame( work, 1000 / ( governor.cap || 60 ), Math.min( 0.1, gap / 1000 ), started && ! paused && ! spawning && ! inMenu && ! bench.on && adaptT >= 0, ! gpuTimer.ok );
			lastFrameJS = stall.end - frameT0;
			SPENT.n ++; if ( SPENT.js.length < 8000 ) SPENT.js.push( lastFrameJS );
			DIP.n ++; DIP.js += lastFrameJS;
			if ( bench.state === 'run' ) {

				// the frame's own account for the benchmark's hitch list (bench.js `frame`)
				const rp = revealPeek(), F = BF;
				const im = renderer.info.memory, np = renderer.info.programs ? renderer.info.programs.length : 0;
				F.idle1 = idleStats.all; F.sh = shadowCache.n - F.sh0; F.warm = rp[ 3 ] - F.w0; F.lets = rp[ 4 ] - F.l0;
				F.tex = Math.max( 0, im.textures - F.t0 ); F.geo = Math.max( 0, im.geometries - F.g0 ); F.prog = Math.max( 0, np - F.p0 );
				bench.frame( frameT0, lastFrameJS, gpuTimer.ok ? gpuTimer.last : 0, drawn.calls, drawn.tris, F );
				F.on = true; for ( const k in F.st ) F.st[ k ] = 0; F.sh0 = shadowCache.n; F.w0 = rp[ 3 ]; F.l0 = rp[ 4 ]; F.t0 = im.textures; F.g0 = im.geometries; F.p0 = np;

			} else BF.on = false;
			frameT0 = 0;
			// the time until the next frame the pacer draws goes to the loading (idle.js)
			// (in the menu not right after a key or the mouse: the menu's own work goes first)
			if ( ! inMenu || ! started || performance.now() - city.touch > 40 ) idleSlot( pacer.lastDraw, pacer.n * pacer.vs );

		}

	}

}

function frame( now ) {

	if ( window.__game.freeze ) { last = now; return; }
	// frame pacing (pacing.js): draw on every n-th refresh of the screen, an even rate (and an even 30 when the governor
	// found that the lowest graphics tier cannot hold 60 on this device)
	pacer.cap = governor.cap;
	if ( vr && vr.on ) { pacer.lastDraw = now; pacer.n = 1; pacer.vs = 1000 / ( vr.hz || 72 ); if ( starved() ) idleSlot( performance.now(), 4 ); } // the headset sets the pace
	else if ( ! pacer.tick( now ) ) return;
	frameT0 = performance.now(); BF.idle0 = idleStats.all;
	// the benchmark's yardstick: the same small sum every frame. When it takes several times its usual, the whole thread was slow
	// (another thread had the core, the phone throttled), not the game's own work that frame (bench.js flag `x`).
	if ( BF.on ) { let a = 0; for ( let i = 0; i < 2000; i ++ ) a += Math.sqrt( i * 1.0001 + a ) % 3; BF.cal = performance.now() - frameT0 + a * 0; }
	// never under a millisecond (22 Dec 2026): `last` is set from performance.now() after a pause, a trip or a results screen, and
	// the next animation frame's own time can lie before that (after a long step on the main thread by seconds). A negative
	// dt ran the pedals' ramps backwards: full throttle, brake and nitro by themselves, for as long as the step had been.
	const dt = city.show ? 0.001 : Math.max( 0.001, Math.min( 0.1, ( now - last ) / 1000 ) ); // (the first drive's frames behind the screen: firstShown)
	last = now;

	if ( ! started ) { pollPad( dt ); return; }


	if ( inMenu && menuView === 'modes' && intro && isShown( $( 'introc' ) ) ) introMap.draw();

	if ( bench.on && ( inMenu || mapOpen || photo ) ) benchStop(); // the benchmark runs on the road only
	if ( bench.state === 'load' && ! spawning ) bench.arrived( performance.now() );

	if ( inMenu && onTable() ) {

		frameStats( dt, false );
		pollPad( dt );
		if ( audio.ctx ) audio.update( 900, 0, 0, 0, 0, true );
		if ( showroomReady() ) renderShowroom( dt );
		if ( ! city.ready && performance.now() - city.touch > 700 ) menuWork( dt, true );
		return;

	}

	if ( inMenu && ! city.ready ) {

		frameStats( dt, false );
		pollPad( dt );
		if ( inMenu && ! city.ready ) menuWork( dt ); // (the pad's button may just have started a drive)
		if ( audio.ctx ) audio.update( 900, 0, 0, 0, 0, true );
		if ( menuView === 'settings' ) drawTacho();
		return;

	}

	if ( mapOpen ) {

		pollPad( dt );
		frameStats( dt, false );
		if ( audio.ctx ) audio.update( vehicle.rpm, 0, 0, 0, 0, true );
		updateBigMap( dt );
		return;

	}

	if ( drone.on && ( inMenu || photo || replay || bench.on ) ) droneOff();
	if ( photo ) { if ( audio.ctx ) audio.update( vehicle.rpm, 0, 0, 0, 0, true ); pollPad( dt ); if ( photo ) photoFrame( dt ); return; }
	if ( replay ) { pollPad( dt ); if ( replay ) replayFrame( dt ); return; }

	stage( 'input' );
	let input = IDLE_IN;
	if ( inMenu ) pollPad( dt ); else if ( drone.piloting && ! paused ) input = droneInput( dt ); else input = readInput( dt );
	frameStats( dt, ! paused && ! spawning && ! inMenu );
	if ( ! paused && ! spawning && ! inMenu && ! bench.on ) telemetry.frame( dt );
	dipFrame( dt, ! paused && ! spawning && ! inMenu && ! photo && ! bench.on );
	if ( paused ) {

		if ( audio.ctx ) audio.update( vehicle.rpm, 0, 0, 0, 0, true );
		// a trip that is under way goes on under a results screen that opened meanwhile (it holds the game without asking
		// setPaused): a held trip left the trip screen standing for as long as the player did not find the way out
		if ( spawning ) { stage( 'spawn' ); trySpawn( dt ); }
		// The still scene behind the pause menu is drawn ten times a second, not at the screen's rate (22 Dec 2026): a game left
		// paused for twenty minutes drew the whole city 120 times a second all that while (Martin: after a long pause "it starts
		// to stutter properly"; whether the heat of that is the cause is not known, but nothing on the screen moved for it).
		if ( spawning || now - pauseDrawT >= 95 ) { pauseDrawT = now; stage( 'render' ); present( scene, camera ); }
		return;

	}

	if ( spawning ) {

		stage( 'spawn' );
		trySpawn( dt );

	} else {

		stage( 'physics' );
		// the benchmark puts the car on its route by the clock (bench.js); nothing is driven
		if ( bench.on ) bench.drive( vehicle, world, performance.now(), dt, benchTmp ); else if ( wash.busy ) wash.drive( vehicle, world, dt, washRaw ); else vehicle.update( dt, input ); // (a drive-through wash takes the car along its lane)
		// the car picks up dirt with the distance driven, by what is under the wheels (races too; never in the air)
		if ( started && ! inMenu && ! bench.on && ! wash.busy && Math.abs( vehicle.speed ) > 1.4 && Math.abs( vehicle.speed ) < 110 && vehicle.wheels[ 2 ].contact && dirt.add( Math.abs( vehicle.speed ) * dt, vehicle.wheels[ 2 ].surf ?? 1 ) ) game.pop( t( 'AUTO ON MUST' ), '', 3.5, t( 'Pesulad on kaardil helesinised' ) );
		// the wipers, the mud drying, how fast the wheels turn (src/windscreen.js)
		{ const w = dirt.tick( dt, vehicle.wheels ); if ( w && started && ! inMenu && ! spawning ) audio.wipe( w === 'start' ); }
		stage( 'world' );
		updateWater( dt );
		trail( dt );
		if ( vehicle.pos.y < world.ground( vehicle.pos.x, vehicle.pos.z, vehicle.pos.y + 3 ) - 8 && ! sink.on ) resetCar();
		// city limit: the grid wall pushes the car back
		const edge = areaAt( vehicle.pos.x, vehicle.pos.z, EDGE );
		if ( ! edge.inside || edge.d < 2.4 ) {

			const nx = - edge.nx, nz = - edge.nz; // out of the area
			const k = edge.inside ? 2.4 - edge.d : 2.4 + edge.d;
			vehicle.pos.x -= nx * k; vehicle.pos.z -= nz * k;
			const vn = vehicle.vel.x * nx + vehicle.vel.z * nz;
			if ( vn > 0 ) {

				vehicle.vel.x -= nx * vn * 1.4; vehicle.vel.z -= nz * vn * 1.4;
				vehicle.impact = Math.max( vehicle.impact, Math.min( 1, vn / 15 ) );

			}

		}

		chunkT -= dt;
		// the three streamers look for new chunks four times a second, each in its own frame
		if ( chunkT <= 0 ) { chunkT = 0.25; chunkPhase = 3; }
		if ( chunkPhase === 3 ) world.update( vehicle.pos.x, vehicle.pos.z ); else if ( chunkPhase === 2 ) roads.update( vehicle.pos.x, vehicle.pos.z ); else if ( chunkPhase === 1 ) facades.update( vehicle.pos.x, vehicle.pos.z );
		if ( chunkPhase ) chunkPhase --;
		farCity.update();

	}

	stage( 'game' );
	if ( started && ! inMenu && ! spawning && ! paused && ( spot.t -= dt ) <= 0 ) keepSpot();
	if ( started && ! inMenu && ! spawning && ! paused && ! bench.on ) football.step( dt, vehicle ); // the balls (src/ball.js)
	if ( ! inMenu && ! bench.on ) { game.update( dt, !! spawning ); if ( started ) career.update( dt ); if ( started && ! spawning ) navTick( dt ); if ( started && ! spawning && ! paused && ! wash.busy ) { boonusTick( dt ); rulesTick( dt ); } }
	if ( ( inMenu || spawning || bench.on || game.run ) && ( wash.busy || wash.gun ) ) wash.cancel( vehicle );
	else if ( started && ! inMenu && ! spawning && ! paused && ! bench.on ) wash.tick( dt, vehicle, ! game.run && ! game.cine && ! game.hold, washRaw );
	wash.frame( dt );
	stage( 'tag' ); // shadow flags apart from the reveal (14 Dec 2026: `rev` read 10 ms a frame and nothing said which half)
	shadowT -= dt;
	if ( shadowT <= 0 ) { tagShadows(); shadowT = 1; }
	else tagNew();
	// Loading work gets about a third of a frame: 1.4 ms at 240 frames a second, 3 ms at 60. While nothing is being driven
	// (menu, spawning) it gets much more.
	fastMs = Math.min( fastMs * 1.002, Math.max( 2, dt * 1000 ) );
	// (8 Dec 2026: a fifth of the frame on every device, not a third: at 120 FPS the frame is 8.3 ms and a 3 ms slice that ran
	// over to 5..7 ms made the frame miss its refresh)
	const share = Math.max( 1, Math.min( lite ? 2 : 3, fastMs * ( lite ? 0.2 : 0.22 ) ) ); // a phone's CPU does the same job 3-4 x slower: smaller slices
	// (window.__game.loadBudget: the test tools' screenshots run on a software renderer at a frame a second and set this high)
	// new meshes reach the graphics card by a byte budget a frame (reveal.js): about 12 MB a second on the light tiers,
	// 40 on the full look; everything at once behind the loading screen and in the menu
	// new meshes in by bytes and by count: 8 MB/s on the light tiers, 24 on the full look, at most 16 a frame (every mesh new
	// to the card is a buffer upload and a first draw; 40 MB/s let in frames of 15..20 ms on Martin's desktop)
	// the kept shadow map is drawn again for new meshes only when one of them casts a shadow inside its box (far trees and
	// street chunks 400 m out came in all the time at speed and kept it redrawing)
	stage( 'reveal' );
	// the menu draws the city on every second frame (the camera only drifts; before the first drive not at all, menuWork); what is
	// let in between two draws reaches the card on the next one, so the meshes come in on the frames that draw
	const menuDraw = ! inMenu || spawning || ++ menuFrames % ( pacer.fps > 45 ? 2 : 1 ) === 0;
	if ( menuDraw && tickReveal( window.__game.loadBudget || spawning || city.show ? Infinity : inMenu ? ( S.detail <= 2 ? 1e6 : 3e6 ) : Math.max( 120e3, ( S.detail <= 2 ? 8e6 : 24e6 ) * dt ), inMenu ? 40 : 16, inShadowBox ) ) shadowCache.dirty = true;
	// While driving the loading runs between the frames (idle.js); a slice in the frame only when that time has dried up
	stage( 'stream' );
	// When the idle time has dried up (`starved`) the loading gets a slice inside the frame, but only out of the room the
	// frame still has before its slot ends (the last drawn frame's JS against the pacer's slot), at least 0.4 ms so the
	// city keeps coming in. A full slice on top of a frame already at its limit pushed it past the slot, which left no idle
	// time, which kept it starved: Vanalinna ring, 11 Dec 2026, frames of 19 ms on a 16.7 ms slot.
	const room = Math.max( 0.4, Math.min( share, pacer.n * pacer.vs * 0.8 - lastFrameJS ) );
	// ...unless the streets are missing where the car is or will be in 3 s (11 Dec 2026, Martin's phone at 215 km/h on Mustamäe
	// tee: the frame never had room, the slice sank to 0.2 ms and he drove on grey ground with no streets). Then the loading gets
	// a full share (twice that for the chunk under the car), whatever the frame costs.
	if ( spawning || inMenu ) { roads.going = null; world.streetsDue = false; }
	const miss = spawning || inMenu ? 0 : roads.missing( vehicle.pos.x, vehicle.pos.z, vehicle.vel.x, vehicle.vel.z );
	// (the menu loads between the frames like a drive: 14 + 10 ms in every frame made it unusable for its first seconds. Nobody
	// at the keys or the mouse for 0.8 s: a slice in the frame too)
	const slice = window.__game.loadBudget || ( spawning ? 0 : inMenu ? 0 : miss ? share * miss : starved() ? room * 0.5 : 0 );
	world.jobBudget = window.__game.loadBudget || ( spawning ? 14 : slice );
	roads.budget = window.__game.loadBudget || ( spawning ? 10 : slice );
	world.frameAllow = world.jobBudget;
	world.animate( dt );
	// During a trip (spawning) everything streams round the destination, and only there: trySpawn has already asked the
	// scenery for it this frame. Asking again here for the place the car left (7 Dec 2026) made every piece of scenery
	// jump between the two places each frame: the parked game cars near the destination were hidden and others built
	// near the old place, sixty times a second, for as long as the trip screen was up.
	const at = spawning ? spawning.at : vehicle.pos;
	world.treeFade( at.x, at.z, dt, scene.fog.far, !! spawning || inMenu );
	if ( world.cards ) world.cards.update( sun, world.cardShadows );
	roads.animate( dt );
	roads.parked.update( dt, at.x, at.z );
	if ( ! spawning ) {

		stage( 'scenery' );
		airport.update( dt, at.x, at.z );
		zooTick( dt );
		structures.update( at.x, at.z );
		fuel.update( at.x, at.z ); charge.update( at.x, at.z ); wash.update( at.x, at.z );
		malls.update( at.x, at.z );
		signs.update( at.x, at.z ); cityGates.update( dt, at.x, at.z ); signals.update( dt, at.x, at.z );
		harbour.update( at.x, at.z );
		vanasadam.update( dt, at.x, at.z );
		bussipark.update( dt, at.x, at.z ); trollipark.update( dt, at.x, at.z );
		kristiine.update( dt, at.x, at.z );
		for ( const p of icePads ) p.update( dt, at.x, at.z ); iceTick();
		kopli.update( dt, at.x, at.z ); cargoShips.update( at.x, at.z ); marinas.update( at.x, at.z ); fleet.update( at.x, at.z ); linda.update( at.x, at.z ); t1show.update( at.x, at.z ); mural.update( at.x, at.z ); stops.update( at.x, at.z ); crossings.audio = audio; crossings.update( dt, at.x, at.z, vehicle, spawning || inMenu || paused ); railway.audio = audio; if ( ! inMenu && ! spawning && vehicle.onGround !== false ) { const q = stopAt( vehicle.pos.x, vehicle.pos.z ); if ( q !== stopWas ) { stopWas = q; if ( q >= 0 ) achEv( 'rail', { what: 'stop', n: STOPS[ q ].n } ); } } railway.update( dt, at.x, at.z, vehicle, spawning || inMenu || paused ); groundPaint.update( at.x, at.z, ! spawning );
		ulemisteLot.update( at.x, at.z );
		cityCars.update( at.x, at.z );
		secrets.update( dt, at.x, vehicle.pos.y, at.z, S.car, ! game.run );
		crates.update( dt, at.x, vehicle.pos.y, at.z, ! game.run ); workshops.update( at.x, at.z );
		if ( started && ! inMenu && ! spawning && ! paused && ! bench.on && ! wash.busy && ! wash.gun ) workshops.tick( vehicle, ! game.run && ! game.cine && ! game.hold );
		if ( started && ! inMenu && ! spawning && ! paused && ! bench.on && ! game.run && ! game.cine && ! game.hold ) dealerTick( dt );
		tabasalu.update( dt, at.x, at.z ); for ( const k of KARTS ) k.update( dt, at.x, at.z );
		vabaduse.update( dt, at.x, at.z, spawning ? undefined : at.y, camera.position.y );
		skijump.update( dt, at.x, at.z );
		maarjamae.update( dt, at.x, at.z ); harjumagi.update( dt, at.x, at.z ); nommeHill.update( at.x, at.z ); nommeTurg.update( dt, at.x, at.z ); if ( vanaka ) vanaka.update( dt, at.x, at.z );
		football.update( dt, at.x, at.z );
		viruGate.update( dt, at.x, at.z ); keilaJuga.update( dt, at.x, at.z );
		tammRamp.update( dt, at.x, at.z ); teletorn.update( dt, at.x, at.z ); climbTick(); rescue.update( dt, started && ! inMenu && ! paused && ! bench.on, car ); pakri.update( dt, at.x, at.z ); laane.update( dt, at.x, at.z ); landmarks.update( dt, at.x, at.z );
		garageRamps.update( dt, at.x, at.z );
		stuntpark.update( dt, at.x, at.z ); quarryWorks.update( dt, at.x, at.z ); concert.update( dt, at.x, at.z, { quiet: paused || mapOpen || !! photo, away: ! started || inMenu } ); kiik.update( dt, at.x, at.z, { quiet: paused || mapOpen || !! photo, away: ! started || inMenu } ); gigPlayer();
		raceway.update( dt, at.x, at.z ); shopSigns.update( dt, at.x, at.z ); ads.update( dt, at.x, at.z );

	}

	droneFrame( dt );
	stage( 'knock' );
	tickKnock( dt ); tickScatter( dt ); tickLoose( dt, vehicle, world );
	roads.names.update( dt, at.x, at.z );
	wall.material.uniforms.uCar.value.copy( vehicle.pos );

	stage( 'car' );
	// car visuals
	car.root.position.copy( vehicle.vpos );
	car.root.quaternion.copy( vehicle.quat );
	// a car whose physics rides higher than its model (car.js `sit`): the shell comes down, before body motion keeps its rest
	if ( car.sit && ! car.sat ) { car.sat = true; car.body.position.y -= car.sit; delete car.body.userData.p0; }
	_side.set( 1, 0, 0 ).applyQuaternion( vehicle.quat );
	vehicle.wheels.forEach( ( w, i ) => {

		const v = car.wheels[ i ];
		// never higher than its arch lets it (car.js wheelTop): over a kerb or on a lowered car the tyre came through the wing
		v.pivot.position.y = Math.min( car.wheelTop ? car.wheelTop[ i ] : Infinity, 0.56 + ( car.sit || 0 ) + ( - 0.05 - w.len ) );
		v.pivot.rotation.y = w.front ? vehicle.steer : 0;
		v.spin.rotation.x += w.omega * dt;
		if ( car.axles ) { // a solid axle: both its wheels lean together, the tube with them; a soft tyre bulges where it stands

			const o = vehicle.wheels[ i ^ 1 ], left = v.pivot.position.x > 0, L = left ? w : o, R = left ? o : w, lean = Math.atan2( R.len - L.len, 2 * vehicle.spec.track ), ax = car.axles[ i >> 1 ];
			v.pivot.rotation.order = 'ZYX'; v.pivot.rotation.z = lean; v.pivot.scale.x = 1 + Math.min( 0.16, ( w.pen || 0 ) * 2.2 );
			if ( i % 2 ) { ax.position.y = ( v.pivot.position.y + car.wheels[ i ^ 1 ].pivot.position.y ) / 2; ax.rotation.z = lean; }

		}
		if ( i === 3 ) { bodyMotion.update( spawning ? 0 : dt, vehicle, S.susp ); if ( spawning ) bodyMotion.reset(); bodyMotion.apply( car, vehicle, car.wheelTop ); }
		// tyre marks on hard surfaces
		const hard = w.surf === 1 || w.surf === 2 || w.surf === 4;
		// clack over tram and train rails
		const rb = w.contact && w.cp ? roads.railBump( w.cp.x, w.cp.z ) : 0;
		if ( rb > 0.012 && ! w.onRail && Math.abs( vehicle.speed ) > 1.5 ) { audio.clack( Math.min( 1, Math.abs( vehicle.speed ) / 15 ) ); if ( i === 0 ) rumble( 0.25, 0.4, 60 ); }
		w.onRail = rb > 0.012;
		// Tyre marks and smoke: only from a tyre whose rubber really rubs over the street, a locked or spinning wheel or one
		// going sideways (src/tyre-fx.js, Martin 23 Dec 2026: every turn at low speed drew lines and squealed). A tyre
		// carrying little weight (the inside ones in a corner) draws fainter.
		let mark = 0, half = 0.115, lat = 0, smokeK = 0;
		if ( ! spawning && w.contact && w.cp ) {

			tyreFx( w, _tfx );
			if ( _tfx.squeal > tyreSq ) tyreSq = _tfx.squeal; if ( _tfx.rub > tyreRub ) tyreRub = _tfx.rub;
			if ( w.surf === 15 ) smokeK = Math.min( 0.3, _tfx.rub / 30 ); // ice: a little white spray, no black mark
			else if ( hard ) { mark = _tfx.mark; half = _tfx.half; lat = _tfx.lat; smokeK = _tfx.smoke; }

		} else w.marking = false;

		skids.add( i, mark > 0 ? w.cp : null, _side, mark, mark > 0 ? w.cp.y + 0.02 : 0, half, lat );
		smoke.emit( i, smokeK, w.cp, vehicle.vel, dt ); if ( smokeK > rpSmoke ) rpSmoke = smokeK;
		// soft ground (lawn, grass track, gravel, sand, earth): every rolling tyre leaves a rut, a sliding one tears the turf
		let rut = 0;
		if ( ! spawning && w.contact && ! hard && w.surf !== 15 && w.cp && Math.abs( vehicle.speed ) > 2 ) {

			const slip = Math.min( 1, Math.max( 0, ( ( w.rho || 0 ) - 0.6 ) / 0.8 ) );
			rut = Math.min( 0.9, 0.3 + 0.6 * Math.max( slip, w.front ? 0 : Math.abs( vehicle.slide ) * 2 * vehicle.drift ) ) * Math.min( 1, 0.5 + ( w.Fz || 0 ) / 5000 );

		}

		const soft = w.surf === 0 || w.surf === 6 ? ruts : ruts2;
		( soft === ruts ? ruts2 : ruts ).add( i, null );
		soft.add( i, rut > 0 ? w.cp : null, _side, rut, rut > 0 ? w.cp.y + 0.025 : 0 );

	} );
	if ( car.moto ) motoPose( dt );
	smoke.update( dt );
	// the replay's film: the last 25 s of driving (src/replay.js)
	if ( started && ! inMenu && ! spawning && ! bench.on && ! wash.busy ) { rbuf.record( dt, vehicle, S.car, vehicle.throttle, rpSmoke ); replayWatch( dt ); } rpSmoke = 0;
	const gy = world.ready ? world.ground( vehicle.pos.x, vehicle.pos.z, vehicle.pos.y ) : 0;
	stage( 'live' );
	{ const m = liveMe, rev = vehicle.gear === - 1; m.pos = vehicle.vpos; m.quat = vehicle.quat; m.vel = vehicle.vel; m.w = vehicle.angVel.y; m.speed = vehicle.speed; m.steer = vehicle.steer; m.rpm = vehicle.rpm;
		m.brake = inMenu ? 0 : rev ? ctl.throttle : ctl.brake; m.reverse = ! inMenu && rev; m.nitro = NOS.on; m.run = !! game.run || bench.on;
		m.car = S.car; m.pi = tunedPi( S.car ); m.paint = S.colors[ S.car ] || 0; m.look = lookNow( S.car ); m.lv = xp.level; m.playing = started && ! spawning && document.visibilityState !== 'hidden'; m.hideTags = inMenu || mapOpen || paused || !! photo || !! replay;
		try { live.update( dt, m ); } catch ( e ) { if ( ! live.err ) { live.err = 1; console.warn( 'live', e ); track( 'error', 'live', String( e && e.message ).slice( 0, 80 ) ); } } }
	car.shadow.position.set( vehicle.vpos.x, gy + 0.1, vehicle.vpos.z );
	car.shadow.rotation.z = vehicle.yaw;
	car.shadow.material.opacity = 0.7 * Math.max( 0, 1 - ( vehicle.pos.y - gy - 0.6 ) / 6 );
	car.root.updateMatrixWorld();
	_up.set( 0, 1, 0 ).applyQuaternion( vehicle.quat );
	if ( offroad ) offroad.tick( dt, started && ! inMenu && ! spawning && ! paused && ! mapOpen && ! photo && ! replay, ! game.run );
	carShadow.update( car.root, gy, vehicle.pos.y - gy < 1.2 ? _up : _up.set( 0, 1, 0 ), sun.castShadow, 0.42 * Math.max( 0, 1 - ( vehicle.pos.y - gy - 0.6 ) / 8 ) );

	updateCockpit( dt );

	stage( 'audio' );
	if ( vehicle.impact > 0.15 && ! lastBang ) { if ( ! inMenu && ! spawning ) achEv( 'hit', { kind: vehicle.hitKind } ); audio.bang( vehicle.impact, vehicle.hitSound || vehicle.hitKind ); rumble( vehicle.impact, vehicle.impact, 160 ); if ( started && ! inMenu && ! spawning ) { boonus.hit( vehicle.hitKind, vehicle.impact, bkNeutral(), bkDist ); if ( ! wash.busy && ! wash.gun && dirt.bump( vehicle.hitKind, vehicle.impact ) ) game.pop( t( 'AUTO ON MUST' ), '', 3.5, t( 'Pesulad on kaardil helesinised' ) ); } } // (a hit dirties the car too: trees, fences, walls)
	lastBang = vehicle.impact > 0.15; vehicle.hitSound = null;
	vehicle.impact *= Math.exp( - dt * 6 );
	// what the tyres sound like: a tyre that really slides (wheelspin, lock-up, going sideways), never one that only turns
	const slide = tyreSq; audio.rubV = tyreRub; tyreSq = 0; tyreRub = 0; // (src/tyre-fx.js: the loudest tyre, by how fast its rubber rubs)
	audio.update( vehicle.rpm, vehicle.throttle, slide, Math.abs( vehicle.speed ), vehicle.boost, inMenu || !! game.cine, vehicle.wheels[ 2 ].contact ? vehicle.wheels[ 2 ].surf : 1, vehicle.wheels );
	if ( audio.ws && ! inMenu && ! spawning && ! game.cine ) audio.ws.drive( dt, vehicle, slide );
	audio.around( dt, vehicle.pos, vehicle.yaw, Math.abs( vehicle.speed ), inMenu || paused || audio.muted );
	{ const rev = vehicle.gear === - 1; car.setBrake( inMenu ? 0 : rev ? ctl.throttle : vehicle.moto ? vehicle.moto.walk ? 0 : Math.max( ctl.brake, ctl.handbrake ? 1 : 0 ) : ctl.brake ); car.setReverse( ! inMenu && rev ? 1 : 0 ); }
	for ( const [ kind, k ] of vehicle.events ) {

		if ( inMenu ) break;
		if ( kind === 'shift' ) audio.shift( 1 );
		else if ( kind === 'flood' ) continue; // (src/offroad.js says it)
		else if ( kind === 'fall' ) { audio.bang( Math.max( 0.35, k ), 'plastic' ); rumble( 0.8, 0.8, 250 ); continue; } // off the bike (moto.js)
		else if ( kind === 'hop' ) { audio.jetBurst( 1 ); rumble( 0.6, 0.4, 220 ); }
		else if ( kind === 'land' ) { audio.jetBurst( 0.35 ); rumble( 0.3, 0.5, 140 ); }
		else if ( audio.synthOn() ) continue; // the engine voice hears the lift itself and makes the blow-off and the afterfire (audio.voiceEvent)
		else if ( kind === 'bov' ) audio.bov( k );
		else { const r = audio.pop( k ); if ( r !== true ) car.pop( r === 'bang' ? Math.max( 0.85, k ) : k ); } // a clip car's bang throws a big flame; a skipped one none

	}

	vehicle.events.length = 0;
	if ( car.jets ) {

		// the Roadster's corner and nose thrusters (drive.js jetStep), their rush, and a cloud of dust and vapour where the down
		// jets hit the ground (the reveal's landing came down "in a cloud of smoke")
		const C = vehicle.hop ? vehicle.jetC : null, Y = vehicle.hop ? vehicle.jetY : null;
		car.jets( C, Y );
		const dk = C ? Math.max( C[ 0 ], C[ 1 ], C[ 2 ], C[ 3 ], Y[ 0 ] * 0.5, Y[ 1 ] * 0.5 ) : 0;
		audio.jetDown( inMenu ? 0 : dk );
		const gy = C ? world.ground( vehicle.pos.x, vehicle.pos.z, vehicle.pos.y ) : 0, hgt = vehicle.pos.y - gy;
		if ( C && hgt < 4 && ! inMenu ) { _jetP.set( vehicle.pos.x, gy + 0.05, vehicle.pos.z ); smoke.emit( 4, Math.max( C[ 0 ], C[ 1 ], C[ 2 ], C[ 3 ] ) * ( 1 - hgt / 4 ), _jetP, vehicle.vel, dt ); }
		else smoke.emit( 4, 0, _jetP, vehicle.vel, dt );

	}
	{ const j = !! vehicle.spec.jets; if ( j !== tpHopOn ) { tpHopOn = j; $( 'tpHop' ).style.display = j ? '' : 'none'; } } // the touch jump button: thruster cars only
	car.animate( dt );

	updateCamera( dt ); if ( vr && vr.on ) vr.seat();
	skyTo( dt );
	sky.material.uniforms.uTime.value += dt; FX.t.value += dt;
	updateShadows( dt );

	// behind the trip screen: a frame every so often is enough to compile the new shaders, the rest of the time builds the city
	stage( 'render' );
	dirt.frame( cp.on ); // the car stands where it is drawn now; from the driver's seat the cabin reads clean to its edges
	// the city in the paint (carenv.js): a side of the reflection cube, not while a trip loads or the shadow map is due
	// (in the menu too: the pass's shaders are compiled before the drive starts)
	if ( ! spawning && menuDraw ) { stage( 'env' ); ENV_O.world = world; ENV_O.pos = vehicle.pos; ENV_O.dt = dt; carEnv.update( ENV_O ); stage( 'render' ); }
	if ( menuDraw && ! ( spawning && ( city.first === 1 || city.first === 2 || ++ travelFrame % 8 ) ) ) {

		if ( ! lite ) lookFx.flow( inMenu || spawning ? 0 : postMat.uniforms.uRush.value, camera, _lookCar.copy( vehicle.pos ).setY( vehicle.pos.y + 0.6 ), vehicle.vel, dt );
		present( scene, camera );
		if ( city.show && ! spawning && -- city.show === 0 ) { city.show = 1; firstShown(); }

	}
	stage( 'hud' );
	const page = ! ( vr && vr.on ); // (the page behind the headset is not read)
	if ( page && ! spawning && ! inMenu ) { renderMinimap( dt ); updateStreet( dt ); }
	// the words on the light pillars (src/beacons.js): what each one is and what to do there
	// the career's three numbers (prototype "Karjäär", 15 Dec 2026): kilometres driven and time played, counted here, kept on
	// this device (store 'life'); races are counted when the results open
	if ( ! spawning && ! inMenu && ! paused && started && ! bench.on && dt > 0 && dt < 0.5 ) { achTick( dt ); life.ms += dt * 1000; life.km += Math.min( 120, Math.abs( vehicle.speed || 0 ) ) * dt / 1000; if ( ( life.dirty += dt ) > 15 ) saveLife(); }
	if ( page && ! spawning && ! inMenu && ! mapOpen && ! paused && started && game.beacons ) beaconLabels.frame( camera, game.beacons.labelItems(), career.keyName(), dt ); else beaconLabels.hide();
	updateBadges( dt );
	if ( phoneHud && ! inMenu ) { phoneHud.update( dt ); beaconLabels.top = phoneHud.free; }
	if ( page && ( ! inMenu || menuView === 'settings' ) ) drawTacho(); // settings: the rev counter shows as a live preview

}

// ---------- boot ----------
selectCar( S.car );
openMenu();
requestAnimationFrame( loop );
if ( VR_ASK ) import( './vr.js' ).then( m => {

	let was = null;
	vr = new m.VR( { renderer, scene, camera, track, quest: QUEST, scale: Math.min( 1.5, Math.max( 0.4, + ( /[?&]vrscale=([\d.]+)/.exec( location.search ) || [] )[ 1 ] || ( QUEST ? 0.8 : 1 ) ) ),
		frame: now => { VR_NOW = now; try { loop( now ); } finally { VR_NOW = - 1; } },
		state: () => ! started || inMenu ? 'menu' : spawning ? 'load' : 'drive',
		eye: seatEye, car: () => car, gpu: () => gpuTimer.last, tier: () => S.detail,
		onStart: () => { was = { cam: S.cam, fov: camera.fov }; S.cam = 6; if ( photo ) photoMode( false ); if ( mapOpen ) closeMap(); if ( paused ) setPaused( false ); },
		onEnd: () => { S.cam = was.cam; camera.fov = was.fov; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); pacer.vs = 1000 / pacer.hz; pacer.n = pacer.minN(); pacer.settle(); cpr = - 1; setPR( pr ); last = performance.now(); } } );
	window.__game.vr = vr;

} );
if ( import.meta.env.DEV ) window.__tr = { ice: icePads[ 0 ], ice2: icePads[ 1 ], get vanaka() { return vanaka; }, mural, kiik, nommeHill, nommeTurg, railway, stops, crossings, linda, t1show, idleTrace, texBytes, get carWarm() { return carWarm; }, get depthWarmObj() { return depthWarm; }, warmScene: () => warmUp( scene ), get loading() { return ( window.__game.loadBudget ? 'L' : '' ) + ( spawning ? 'S' : '' ) + ( city.show ? 'C' : '' ) + ( inMenu ? 'M' : '' ); }, pinTier: v => { S.gfx = v; governor.cap = 0; governor.trial = null; setTier( v, 'hand' ); }, openBench, benchStart, shadowCache, sun, get bench() { return bench; }, get scene() { return scene; }, get renderer() { return renderer; }, idleSteps, rbuf, signs, zooTrain, trollipark, speedway, zooAct, get replay() { return replay; }, get filmer() { return filmer; }, nav, karts: KARTS, football, maarjamae, harjumagi, vabaduse, skijump, stuntpark, quarryWorks, concert, game, vehicle, airport, vanasadam, bussipark, kristiine, kopli, cargoShips, malls, harbour, structures, ulemisteLot, cityCars, tabasalu, oismaeKart, raceway, tickKnock, world, startGame, camera, S };
boot();

// test hooks
window.__game = { get phoneHud() { return phoneHud; }, showNowPlaying, toast, raceway, limits, boonus, roadRules, rescue, railway, stops, crossings, linda, t1show, GLINT, marinas, horizon, skyTo, drone, droneKey, droneShot, droneFollow, droneView, landmarks, ach, achPage, setCareerTab, pakri, laane, teletorn, get nav() { return nav; }, navNearest, navPickAt, crates, CRATES, spawnAt, workshops, WORKSHOPS, shopCard, get showCar() { return showCar; }, charge, get replay() { return replay; }, replayOpen, replayClose, replayKey, rbuf, get ultra() { return ultra; }, ladder, lookFx, setPR: v => setPR( v ), get look() { return { pr, cpr, rs, w: lookRT.width, h: lookRT.height }; }, wash, dirt, bench, benchStart, goPlace, openRaceMode, get live() { return live; }, photoMode, get photo() { return photo; }, skijump, farCity, carEnv, FX, career, boonus, carOpen, secrets, smoke, shopSigns, ads, setTier: ( v, w ) => setTier( v, w ), openResults, malls, fuel, get hub() { return hub; }, showView, xp, structures, streets, layout, placeWidgets, game, startGame, get inMenu() { return inMenu; }, audio, renderer, scene, camera, sun, openMap, closeMap, teleport, big, mini, orbit, get mapOpen() { return mapOpen; }, vehicle, world, roads, facades, ctl, keys, skids, CAR_SPECS, S, selectCar, setPaused, cycle, get car() { return car; }, get spawning() { return spawning; }, get paused() { return paused; } };

// ---------- map faults (Martin, 11 Dec 2026), Kaardipatrull for everyone (14 Dec 2026): B or the pause menu's "Märgi kaardiviga"
// freezes the drive, takes a screenshot and the place (car, camera), and the form sends quick tags, severity and a note
// (POST /api/dev/mark, worker devmarks). Every signed-in player may; the answer carries the XP (10 new, 5 "me too"). Later XP
// (+100 when the fault is fixed or 3 players back it) comes from GET /api/patrol/me (patrolClaim). A fixed fault near the car
// is a check task: the same form asks "is it fixed?" first. Nobody confirms anything by hand. The list of faults stays
// /map/dev/ for ROBOT_USERS; players see only the heat map (Sõida > Kaardipatrull).
var devOn, devFor, devShot, devKinds, devSev, devBusy, devRobot; // var, no values: refreshAccount() may run devCheck() before this line
var patrolOn, patrolTasks, patrolAt, patrolHere, patrolSaid, patrolClaimT; // the patrol mode and its check tasks (see patrolTick)
function devCheck() {

	CTL.dev.on = true; devOn = true; // the key and the pause button are everyone's now
	const u = account.user || null;
	if ( u === devFor ) return;
	devFor = u; devRobot = false;
	if ( u ) { account.devOk().then( v => { if ( devFor !== u ) return; devRobot = v; } ); patrolClaim(); } // (the benchmark's page opens for this account: benchOpen)

}

function devCapture() {

	present( scene, camera );
	const W = Math.min( devRobot ? 1280 : 960, canvasEl.width ), c = document.createElement( 'canvas' );
	c.width = W; c.height = Math.max( 1, Math.round( canvasEl.height * W / canvasEl.width ) );
	c.getContext( '2d' ).drawImage( canvasEl, 0, 0, c.width, c.height );
	const d = new THREE.Vector3(); camera.getWorldDirection( d );
	const r = v => Math.round( v * 100 ) / 100, p = vehicle.pos;
	devShot = { pic: c.toDataURL( 'image/jpeg', devRobot ? 0.8 : 0.7 ), x: r( p.x ), y: r( p.y ), z: r( p.z ), yaw: r( vehicle.yaw ),
		cam: { x: r( camera.position.x ), y: r( camera.position.y ), z: r( camera.position.z ), dx: r( d.x ), dy: r( d.y ), dz: r( d.z ), fov: camera.fov } };

}

function devPick( row, attr, v ) { for ( const b of $( row ).querySelectorAll( 'button' ) ) b.classList.toggle( 'on', b.dataset[ attr ] === String( v ) ); }

const PATROL_TAG = { post: 'Post / puu teel', auto: 'Auto teel', jooned: 'Jooned kõverad / topelt', ulekaik: 'Ülekäik liiga pikk', viadukt: 'Viadukt / sild vigane', hupe: 'Hüpe / aste teel', tee: 'Tee artefakt / laik', hangub: 'Hangub / kukub läbi', hoone: 'Hoone', objekt: 'Objekt / puu', muu: 'Muu' };
const patrolTagText = k => String( k || 'muu' ).split( ',' ).map( x => t( PATROL_TAG[ x ] || x ) ).join( ', ' );

function devOpen() {

	if ( ! devOn || ! started || inMenu || spawning || mapOpen || photo || ( hub && hub.open ) || shopCard.open ) return;
	if ( ! account.user ) {

		if ( paused ) setPaused( false );
		toast( t( 'Logi sisse, et kaardivigu märkida ja XP-d saada' ), 3500 );
		career.askAccount( 'patrol' );
		return;

	}

	devCapture();
	if ( ! paused ) setPaused( true );
	devKinds = new Set(); devSev = 2; devTags(); devPick( 'dv-sev', 's', devSev );
	$( 'dv-note' ).value = '';
	$( 'dv-notebox' ).hidden = ! devRobot; // free text only for ROBOT_USERS (Martin, 14 Dec 2026: players would write rubbish there)
	$( 'dv-pic' ).src = devShot.pic;
	// a fixed fault close by: ask about it first
	const p = vehicle.pos, task = ( patrolTasks || [] ).find( q => Math.hypot( q.x - p.x, q.z - p.z ) < 60 );
	devShot.task = task || null;
	$( 'dv-task' ).hidden = ! task;
	if ( task ) $( 'dv-task-t' ).textContent = t( 'Siin parandati: %s. Kas on korras?' ).replace( '%s', patrolTagText( task.kind ) );
	const en = worldToEN( devShot.x, devShot.z );
	$( 'dv-where' ).textContent = `${career.districtOf( devShot.x, devShot.z )}  |  x ${devShot.x.toFixed( 0 )}  z ${devShot.z.toFixed( 0 )}  |  E ${en.E.toFixed( 0 )}  N ${en.N.toFixed( 0 )}`;
	pauseView( 'dev', task ? 'dv-yes' : null ); // the first quick tag, so the form opens at its top

}

async function devSave() {

	if ( ! devShot || devBusy ) return;
	devBusy = true; $( 'dv-save' ).disabled = true;
	try {

		const d = career.districtOf( devShot.x, devShot.z ), { task, ...shot } = devShot;
		const r = await account.devMark( { ...shot, d, kinds: devKinds.size ? [ ...devKinds ] : [ 'muu' ], sev: devSev, note: devRobot ? $( 'dv-note' ).value.trim() : '' } );
		devShot = null;
		setPaused( false );
		if ( r && r.xp ) ach.add( 'mark' );
		if ( r && r.xp ) xp.add( r.xp, t( r.dup ? 'Kaardipatrull: mina ka' : 'Kaardiviga märgitud' ), 'patrol' );
		toast( r && r.own ? t( 'Sa oled selle vea juba märkinud' ) : r && r.again ? t( 'See viga on sinult juba kirjas' ) : r && r.dup ? t( 'Juba teada, aitäh! Märkijaid: %n' ).replace( '%n', r.n ) : t( 'Kaardiviga märgitud. Parandus tuleb automaatselt.' ), 2600 );
		track( 'patrol', r && r.dup ? 'dup' : 'new', d );

	} catch ( e ) { toast( e.message || t( 'Ei saanud salvestada' ), 3000 ); }
	devBusy = false; $( 'dv-save' ).disabled = false;

}

async function devAnswer( ok ) {

	const task = devShot && devShot.task;
	if ( ! task || devBusy ) return;
	devBusy = true;
	try {

		const r = await account.patrolCheck( task.id, ok );
		patrolTasks = ( patrolTasks || [] ).filter( q => q.id !== task.id );
		devShot = null;
		setPaused( false );
		if ( r ) ach.add( 'check' );
		if ( r && r.xp ) xp.add( r.xp, t( 'Kaardipatrull: kontrollitud' ), 'patrol' );
		toast( ok ? t( 'Aitäh! Märgitud korras olevaks.' ) : t( 'Aitäh! Viga läheb uuesti parandusse.' ), 2600 );
		track( 'patrol', ok ? 'check-ok' : 'check-no', task.d || '' );

	} catch ( e ) { toast( e.message || t( 'Ei saanud salvestada' ), 3000 ); }
	devBusy = false;

}

// tags: any number of them (Martin, 13 Dec 2026); none picked = 'muu'
function devTags() { for ( const b of $( 'dv-kind' ).querySelectorAll( 'button' ) ) b.classList.toggle( 'on', devKinds.has( b.dataset.k ) ); }
for ( const b of $( 'dv-kind' ).querySelectorAll( 'button' ) ) b.onclick = () => { devKinds.has( b.dataset.k ) ? devKinds.delete( b.dataset.k ) : devKinds.add( b.dataset.k ); devTags(); };
for ( const b of $( 'dv-sev' ).querySelectorAll( 'button' ) ) b.onclick = () => { devSev = + b.dataset.s; devPick( 'dv-sev', 's', devSev ); };
$( 'dv-save' ).onclick = devSave;
$( 'dv-yes' ).onclick = () => devAnswer( true );
$( 'dv-no' ).onclick = () => devAnswer( false );
$( 'dv-cancel' ).onclick = () => { devShot = null; setPaused( false ); };
$( 'p-dev' ).onclick = () => devOpen();
$( 'p-photo' ).onclick = () => photoMode( true );
$( 'p-drone' ).onclick = () => { setPaused( false ); droneKey(); };
$( 'p-replay' ).onclick = () => replayOpen( 'pause' );
$( 'dv-note' ).onclick = () => $( 'dv-note' ).focus();
$( 'dv-note' ).onkeydown = e => {

	if ( e.code === 'Escape' || e.code === 'Tab' ) { e.target.blur(); e.preventDefault(); }
	else if ( ( e.code === 'Enter' || e.code === 'NumpadEnter' ) && ( e.ctrlKey || e.metaKey ) ) { e.preventDefault(); devSave(); }
	e.stopPropagation();

};

// XP that waited on the server (the +100s): into the ledger, once; then again every ten minutes while signed in
async function patrolClaim() {

	clearTimeout( patrolClaimT );
	patrolClaimT = setTimeout( patrolClaim, 600000 );
	if ( ! account.user || document.hidden ) return null;
	const r = await account.patrolMe();
	if ( ! r ) return null;
	for ( const o of r.owed || [] ) {

		xp.add( o.n, t( o.why === 'crowd' ? 'Sinu kaardiviga kinnitati' : 'Sinu kaardiviga parandati' ), 'patrol' );
		toast( t( o.why === 'crowd' ? 'Kolm mängijat kinnitasid sinu kaardivea: +%n XP' : 'Sinu märgitud kaardiviga on parandatud: +%n XP' ).replace( '%n', o.n ), 3200 );

	}

	return r;

}

// the patrol mode: check tasks near the car (fixed faults); close to one, a note says to press B. Fetched when the car has
// moved 600 m or a minute has passed, only while the mode is on and the player drives freely.
function patrolTick() {

	if ( ! patrolOn || ! started || inMenu || paused ) return;
	if ( game.run || ! account.user ) { patrolOn = false; return; }
	const p = vehicle.pos;
	if ( ! patrolAt || Math.hypot( p.x - patrolAt.x, p.z - patrolAt.z ) > 600 || performance.now() - patrolAt.t > 60000 ) {

		patrolAt = { x: p.x, z: p.z, t: performance.now() };
		account.patrolTasks( p.x, p.z ).then( L => { patrolTasks = L; } );
		patrolHeatNow();

	}

	const near = ( patrolTasks || [] ).find( q => Math.hypot( q.x - p.x, q.z - p.z ) < 45 );
	if ( near && near.id !== patrolSaid ) { patrolSaid = near.id; patrolHere = near; toast( t( 'Siin parandati viga (%s). Vaata ringi ja vajuta B: kas on korras?' ).replace( '%s', patrolTagText( near.kind ) ), 5000 ); }

}
setInterval( patrolTick, 1500 );

// start patrolling: free roam with the mode on; with a task, the car starts 20 m before the fixed fault, facing it
function patrolStart( task ) {

	patrolOn = true; patrolAt = null; patrolSaid = null;
	patrolHeatNow(); // the minimap's heat map
	if ( task ) {

		const yaw = task.yaw != null ? task.yaw : 0;
		patrolTasks = [ task, ...( patrolTasks || [] ).filter( q => q.id !== task.id ) ];
		game.goTo( task.x - Math.sin( yaw ) * 20, task.z - Math.cos( yaw ) * 20, yaw );

	}

	toast( t( task ? 'Kaardipatrull: sõida edasi ja vaata, kas viga on parandatud. Vajuta B.' : 'Kaardipatrull: näed viga? Vajuta B (pausimenüüs "Märgi kaardiviga").' ), 5000 );
	track( 'patrol', 'start', task ? 'check' : 'free' );

}

// Kaardipatrull's landing page on Sõida (Martin, 14 Dec 2026: every mode gets its landing page in the main menu): what it is and
// what to do, the start button, your numbers, the districts with their open faults and checks, and the patrol board on tabs
// (all of it, your district). The detail pane beside it (openPatrol) shows the heat map.
var patrolMine = null, patrolHeat = null, patrolHeatT = 0, patrolBoardTab = 'patrol';
async function patrolHeatNow() {

	if ( patrolHeat && performance.now() - patrolHeatT < 300000 ) return patrolHeat;
	const H = await account.patrolHeat();
	if ( H ) { patrolHeat = H; patrolHeatT = performance.now(); }
	return patrolHeat;

}

function patrolGo() {

	if ( ! account.user ) { showView( 'settings', { tab: 'acct', push: true } ); return; }
	game.stop(); startGame(); patrolStart( null );

}

function patrolLanding() {

	const signed = !! account.user, sec = mkEl( 'section', 'mlp patrol-page' ); sec.dataset.k = 'patrol';
	const left = mkEl( 'div', 'polt-me' ), hero = mkEl( 'div', 'mlp-hero' ), ic = mkEl( 'span', 'mlp-ic' ), txt = mkEl( 'div', 'mlp-txt' );
	ic.innerHTML = kindIcon( 'patrol' );
	txt.append( mkEl( 'span', 'ui-label', t( 'Mängumood' ) ), mkEl( 'h3', '', t( 'Kaardipatrull' ) ), mkEl( 'p', '', t( 'Sõida linnas, leia kaardivead ja märgi need. Iga märge teeb Tallinna paremaks ja annab XP-d.' ) ) );
	const ul = mkEl( 'ul', 'mlp-pts' );
	for ( const x of t( 'Näed viga? Vajuta B või pausimenüüs "Märgi kaardiviga"\nVali kiirvalikust, mis valesti on: pilt ja koht lähevad ise kaasa\n+10 XP kohe, +100 XP kui viga parandatakse või kolm mängijat seda kinnitavad\nParandatud kohtades vasta "kas on korras?": +20 XP' ).split( '\n' ) ) ul.append( mkEl( 'li', '', x ) );
	const go = mkEl( 'button', 'ui-btn primary nav pt-go', signed ? t( 'Alusta patrulli' ) : t( 'Logi sisse ja alusta' ) ); go.onclick = patrolGo;
	txt.append( ul, go );
	hero.append( ic, txt );
	// your numbers (after GET /api/patrol/me) and the city's (the heat map's counts)
	const stats = mkEl( 'div', 'polt-stats' ), cell = ( v, l ) => { const c = mkEl( 'div' ); c.append( mkEl( 'b', '', v ), mkEl( 'small', '', l ) ); stats.append( c ); return c.firstChild; };
	const sMarks = cell( signed ? '…' : '–', t( 'Sinu märked' ) ), sFixed = cell( signed ? '…' : '–', t( 'Sinu parandatud' ) ), sOpen = cell( '…', t( 'Lahtisi vigu linnas' ) ), sAll = cell( '…', t( 'Parandatud kokku' ) );
	const dist = mkEl( 'div', 'pt-dist' );
	left.append( hero, stats, mkEl( 'span', 'ui-label', t( 'Linnaosad' ) ), dist );
	// the board: all patrol XP, or the district the car is in
	const side = mkEl( 'div', 'mlp-board' ), tabs = mkEl( 'div', 'mlp-tabs' ), box = mkEl( 'div' );
	const here = career.districtOf( vehicle.pos.x, vehicle.pos.z ), hereId = 'patrol.' + patrolSlug( here );
	const load = id => {

		patrolBoardTab = id;
		for ( const b of tabs.children ) b.setAttribute( 'aria-pressed', b.dataset.id === id );
		box.innerHTML = ''; box.append( mkEl( 'div', 'lbnote', t( 'Laen edetabelit…' ) ) );
		const gen = ++ mlpGen, info = boardInfo( id );
		account.boardFull( id ).then( B => {

			if ( gen !== mlpGen ) return;
			box.innerHTML = '';
			if ( ! B ) { box.append( mkEl( 'div', 'lbnote', t( 'Edetabelit ei saanud laadida. Proovi hiljem uuesti.' ) ) ); return; }
			podiumBoard( box, { limit: 10, rows: B.rows.map( r => ( { rank: r.rank, username: r.username, value: info.fmt( r.v ), sub: '', mine: r.mine, fn: () => gotoBoard( id ) } ) ),
				me: B.me && { rank: B.me.rank, value: info.fmt( B.me.v ), sub: '' }, invite: { text: t( 'Märgi esimene kaardiviga ja oled tabelis' ), cta: t( 'Alusta patrulli' ), go: patrolGo } } );

		} );

	};
	for ( const [ id, l ] of [ [ 'patrol', t( 'Kogu linn' ) ], [ hereId, here ] ] ) { const b = mkEl( 'button', 'nav', l ); b.dataset.id = id; b.onclick = () => load( id ); tabs.append( b ); }
	side.append( mkEl( 'span', 'ui-label', t( 'Kaardipatrull' ) + ' | ' + t( 'Edetabel' ) ), tabs, box );
	sec.append( left, side );
	load( patrolBoardTab === 'patrol' ? 'patrol' : hereId );
	// the numbers come in after the page is drawn
	const gen = mlpGen;
	Promise.all( [ patrolHeatNow(), signed ? patrolClaim() : null ] ).then( ( [ H, M ] ) => {

		if ( ! sec.isConnected ) return;
		if ( M ) { patrolMine = M; sMarks.textContent = String( M.marks ); sFixed.textContent = String( M.fixed ); }
		sOpen.textContent = H ? String( H.tot.open || 0 ) : '–'; sAll.textContent = H ? String( H.tot.fixed || 0 ) : '–';
		patrolDistricts( dist, H );

	} );
	return sec;

}

// the districts: open faults and fixes waiting for a check; "Kontrolli" drives to the nearest one there
function patrolDistricts( box, heat ) {

	box.innerHTML = '';
	const signed = !! account.user, add = ( tag, cls, txt ) => { const e = mkEl( tag, cls, txt ); box.append( e ); return e; };
	add( 'span', 'h', t( 'Linnaosa' ) ); add( 'span', 'h', t( 'Lahtised' ) ); add( 'span', 'h', t( 'Kontrolli' ) );
	for ( const D of DISTRICTS ) {

		const v = ( ( heat && heat.dist ) || {} )[ D.name ] || { open: 0, check: 0 };
		add( 'span', '', D.name ); add( 'em', '', String( v.open ) );
		const b = add( 'button', 'nav', v.check ? `${v.check} ›` : '0' );
		b.disabled = ! v.check || ! signed;
		b.onclick = async () => {

			const p = vehicle.pos, L = await account.patrolTasks( p.x, p.z, D.name );
			if ( ! L.length ) { toast( t( 'Siin pole praegu midagi kontrollida' ), 2500 ); return; }
			patrolTasks = L; game.stop(); startGame(); patrolStart( L[ 0 ] );

		};

	}

}

// the heat map on the minimap (and the big map) while patrolling: open faults within reach, red where they gather;
// fixed faults to check as pins in the patrol colour
function patrolMapMarks( x, z, R ) {

	if ( ! patrolOn || ! patrolHeat ) return { heat: null, tasks: null };
	const c = patrolHeat.cell || 50, heat = [];
	for ( const [ cx, cz, n ] of patrolHeat.cells || [] ) {

		const wx = cx * c, wz = cz * c;
		if ( R && ( Math.abs( wx - x ) > R || Math.abs( wz - z ) > R ) ) continue;
		const p = worldToEN( wx, wz ); heat.push( { E: p.E, N: p.N, n, r: c } );

	}

	const tasks = ( patrolTasks || [] ).map( q => worldToEN( q.x, q.z ) );
	return { heat, tasks };

}

// Sõida > Kaardipatrull: the guide, the heat map of open faults, your numbers, the districts and their check tasks, the board
async function openPatrol( page ) {

	if ( page ) openDetail(); // on a phone the detail pane is a page of its own
	const signed = !! account.user, heat = { cells: [], dist: {}, tot: { open: 0, fixed: 0, check: 0 } }, me = { marks: 0, fixed: 0, votes: 0, checks: 0 };
	const o = { k: 'patrol', kind: t( 'Kaardipatrull' ), title: t( 'Leia kaardivead' ), board: 'patrol',
		text: t( 'Näed sõites viga? Vajuta B või pausimenüüs "Märgi kaardiviga"\nVali kiirvalikust, mis valesti on: pilt ja koht salvestuvad ise\n+10 XP kohe, +5 XP kui keegi oli sama juba märkinud\n+100 XP, kui viga parandatakse või kolm mängijat seda kinnitavad\nParandused tulevad automaatselt, kaardil on ainult vigade tihedus\nKontrolli parandusi: sõida kohale ja vasta, kas on korras (+20 XP)' ),
		cta: signed ? t( 'Alusta patrulli' ) : t( 'Logi sisse ja alusta' ),
		stats: [ [ '…', t( 'Lahtisi vigu' ) ], [ '…', t( 'Parandatud' ) ], [ signed ? '…' : '–', t( 'Sinu märked' ) ], [ signed ? '…' : '–', t( 'Sinu parandatud' ) ] ],
		marks: [],
		go: () => patrolGo() };
	showDetail( o );
	const [ H, M ] = await Promise.all( [ patrolHeatNow(), signed ? patrolClaim() : null ] );
	if ( intro !== o ) return;
	Object.assign( heat, H || {} ); if ( M ) Object.assign( me, M );
	// the heat map: one dot per 50 m cell with open faults, bigger and redder the more there are
	const cell = heat.cell || 50;
	o.marks = ( heat.cells || [] ).map( ( [ cx, cz, n ] ) => mk( cx * cell, cz * cell, n >= 6 ? '#ff2a2a' : n >= 3 ? '#e5484d' : '#f08a8d', '', n >= 6 ? 4 : 3 ) );
	o.heat = ( heat.cells || [] ).map( ( [ cx, cz, n ] ) => { const p = worldToEN( cx * cell, cz * cell ); return { E: p.E, N: p.N, n, r: cell * 4 }; } ); // a glow big enough to read at city scale
	o.stats = [ [ String( heat.tot.open || 0 ), t( 'Lahtisi vigu' ) ], [ String( heat.tot.fixed || 0 ), t( 'Parandatud' ) ], [ signed ? String( me.marks ) : '–', t( 'Sinu märked' ) ], [ signed ? String( me.fixed ) : '–', t( 'Sinu parandatud' ) ] ];
	showDetail( o );
	// on a phone the detail page has no landing beside it: the districts go under the text
	if ( isNarrow() ) { const box = mkEl( 'div', 'pt-dist' ); patrolDistricts( box, heat ); $( 'in-text' ).append( box ); }

}

// /c/<code> (the link drawn into a replay, src/replay.js; the worker sends it on as /?c=<code>): the visitor starts at the clip's
// place, facing its way, in its car when that car is open to them
{

	const code = new URLSearchParams( location.search ).get( 'c' ), v = clipPlace( code );
	if ( code ) history.replaceState( null, '', location.pathname );
	if ( v ) {

		track( 'clip-link', code, document.referrer ? new URL( document.referrer ).hostname : '' );
		const id = CAR_SPECS[ v.car ] && CAR_SPECS[ v.car ].id;
		const go = () => { if ( ! started || inMenu ) return setTimeout( go, 500 ); if ( id && id !== S.car && carOpen( id ) ) selectCar( id ); keepYaw = v.yaw; spawnAt( new THREE.Vector3( v.x, 0, v.z ) ); };
		setTimeout( go, 500 );

	}

}

// /?goto=x,z[,yaw] (the "drive there" link of /map/dev/): the car starts at that place
{

	const g = new URLSearchParams( location.search ).get( 'goto' );
	const v = g ? g.split( ',' ).map( Number ) : null;
	if ( v && v.length >= 2 && v.every( Number.isFinite ) ) {

		const go = () => { if ( ! started || inMenu ) return setTimeout( go, 500 ); keepYaw = v.length > 2 ? v[ 2 ] : null; spawnAt( new THREE.Vector3( v[ 0 ], 0, v[ 1 ] ) ); };
		setTimeout( go, 500 );

	}

}

// robot 4 (src/robot.js): /?robot runs the street photo comparison in this tab; players never load it
if ( /[?&]robot\b/.test( location.search ) ) import( './robot.js' ).then( m => m.startRobot( window.__game ) );
