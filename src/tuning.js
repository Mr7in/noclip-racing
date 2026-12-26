// Tuning (19 Dec 2026, project doc claude/tuuning-skoop.md): which part opens how. A part opens once for the account and
// fits every car. Stage 1 (this file's first version) has the wheels and their XP levels; the other ways a part is won
// (part crates hidden in town, a circuit's record, a workshop's task, a Live city event) come with the later stages:
// until then those parts are in the garage to look at, with how they will be won.
import { WHEEL_IDS } from './wheels.js';
import { giftOpen, giftDay } from './streak-gifts.js';

// src: xp (lv = the level), crate, track, shop, live. Martin's split, 19 Dec 2026: six wheels on levels, four in crates,
// three for circuits, two from workshops, one from the Live city.
export const WHEEL_UNLOCKS = {
	basket: { src: 'xp', lv: 2 }, tuner: { src: 'xp', lv: 7 }, apex: { src: 'xp', lv: 13 }, rotor: { src: 'xp', lv: 22 }, werk: { src: 'xp', lv: 33 }, tourer: { src: 'xp', lv: 41 },
	dish: { src: 'crate' }, infinity: { src: 'crate' }, comet: { src: 'crate' }, pony: { src: 'crate' },
	mesh: { src: 'track' }, oval: { src: 'track' }, sideways: { src: 'track' },
	rotary: { src: 'shop', n: 3 }, trail: { src: 'shop', n: 20 },
	stud: { src: 'crate' }, // was the Live city's; in the An-12's crate since the wings went (20 Dec 2026, evening)
	...Object.fromEntries( WHEEL_IDS.filter( id => giftDay( 'wheel', id ) ).map( id => [ id, { src: 'streak', d: giftDay( 'wheel', id ) } ] ) ), // the daily streak's
};
export const SRC_NAME = { xp: 'XP', crate: 'Jupikast linnas', track: 'Ringraja rekord', shop: 'Töökojad', live: 'Live linna sündmus', streak: 'Päevaseeria' };
// the wheels in the garage's order: the level ones by level, then by how they are won
const ORDER = { xp: 0, crate: 1, track: 2, shop: 3, live: 4, streak: 5 };
const ordered = ( ids, U ) => ids.filter( id => U[ id ] ).sort( ( a, b ) => ( ORDER[ U[ a ].src ] - ORDER[ U[ b ].src ] ) || ( ( U[ a ].lv || U[ a ].d || 0 ) - ( U[ b ].lv || U[ b ].d || 0 ) ) || ids.indexOf( a ) - ids.indexOf( b ) );
export const WHEEL_ORDER = ordered( WHEEL_IDS, WHEEL_UNLOCKS );
// owned: a Set of part ids won in the game (crates, records, tasks, events); all: everything open (the tuning pack, a test)
export function wheelOpen( id, level, owned, all, U = WHEEL_UNLOCKS ) {

	const u = U[ id ];
	if ( ! u ) return false;
	if ( all || ( owned && owned.has( id ) ) || giftOpen( 'wheel', id ) ) return true;
	return u.src === 'xp' && level >= u.lv;

}

export { PART_FX, fxId, partFx, tunedSpec } from './part-fx.js';
import { PART_FX, fxId } from './part-fx.js';
// The aero parts (20 Dec 2026, evening, Martin: no wings, skirts or scoops, they never fitted every car; the splitter stays, and
// aero discs of our own brand, Hiireform, on the front wheels only). On or off per car (S.aero[ car ] = { splitter: 1, dslot: 1 });
// parts of one `slot` take each other's place. `brand` goes before the name where the part stands alone.
export const AERO = [
	{ id: 'splitter', name: 'Esisplitter', slot: 'splitter' },
	{ id: 'discs', name: 'Turbiin', slot: 'discs', brand: 'Hiireform' }, { id: 'dslot', name: 'Pilu', slot: 'discs', brand: 'Hiireform' }, { id: 'dring', name: 'Ring', slot: 'discs', brand: 'Hiireform' },
];
export const AERO_UNLOCKS = {
	splitter: { src: 'xp', lv: 6 }, discs: { src: 'xp', lv: 10 }, dslot: { src: 'crate' }, dring: { src: 'crate' },
};
export const aeroSlot = id => AERO.find( a => a.id === id ).slot;
// what the crates gave before the wings went: whoever found one has what lies in it now
export const PART_NOW = { touring: 'dslot', step: 'dring', circuit: 'stud' };
export const aeroOpen = ( id, level, owned, all ) => wheelOpen( id, level, owned, all, AERO_UNLOCKS );

// the engine parts (20 Dec 2026, Martin): six kinds, each in three stages. A part's id is kind + stage ('turbo2'); a car has
// one stage of a kind on (S.engine[ car ] = { turbo: 2, ... }). Names follow the car (engineName): an engine without a turbo
// gets a supercharger, an electric car an inverter and battery cooling in the same places.
export const STAGES = [ 'Street', 'Sport', 'Race' ];
export const ENGINE = [
	{ kind: 'turbo', name: 'Turbo', na: 'Kompressor', ev: 'Inverter', line: 'Võimsus kesk- ja ülapööretel', evLine: 'Rohkem jõudu keskmisel ja suurel kiirusel' },
	{ kind: 'exhaust', name: 'Väljalase', ev: 'Aku jahutus', line: 'Võimsus ülapööretel, valjem heli', evLine: 'Võimsus püsib suurel kiirusel' },
	{ kind: 'ecu', name: 'ECU', line: 'Võimsus kõigil pööretel, paugud gaasi lahtilaskmisel', evLine: 'Võimsus kogu ulatuses' },
	{ kind: 'weight', name: 'Kaalu vähendus', line: 'Kergem auto: kiirendus, kurvid, pidurdus' },
	{ kind: 'tyres', name: 'Rehvid', line: 'Haare kurvis, stardis ja pidurdusel' },
	{ kind: 'brakes', name: 'Pidurid', line: 'Lühem pidurdusmaa' },
];
export const ENGINE_IDS = ENGINE.flatMap( k => [ 1, 2, 3 ].map( n => k.kind + n ) );
export const engineSort = spec => spec && spec.ev ? 'ev' : spec && ! spec.turbo ? 'na' : 'turbo';
export const engineName = ( k, spec ) => k[ engineSort( spec ) ] || k.name;
export const carEngine = id => id !== 'f108' && id !== 'ktm300'; // the F1 car and the motorcycle take no parts
// Martin's split: three kinds on XP levels, three from workshops; the levels and counts are Claude's
export const ENGINE_UNLOCKS = {
	exhaust1: { src: 'xp', lv: 3 }, exhaust2: { src: 'xp', lv: 21 }, exhaust3: { src: 'xp', lv: 36 },
	ecu1: { src: 'xp', lv: 9 }, ecu2: { src: 'xp', lv: 26 }, ecu3: { src: 'xp', lv: 39 },
	turbo1: { src: 'xp', lv: 16 }, turbo2: { src: 'xp', lv: 31 }, turbo3: { src: 'xp', lv: 45 },
	brakes1: { src: 'shop', n: 2 }, brakes2: { src: 'shop', n: 10 }, brakes3: { src: 'shop', n: 24 },
	weight1: { src: 'shop', n: 4 }, weight2: { src: 'shop', n: 15 }, weight3: { src: 'shop', n: 30 },
	tyres1: { src: 'shop', n: 6 }, tyres2: { src: 'shop', n: 18 }, tyres3: { src: 'shop', n: 36 },
};
export const engineOpen = ( id, level, owned, all ) => wheelOpen( id, level, owned, all, ENGINE_UNLOCKS );

// a part's effect in words for the garage (until the PI of claude/autoklassid-pi-skoop.md is in: then its PI points)
export function fxText( id, t ) {

	const p = PART_FX[ fxId( id ) ]; if ( ! p ) return '';
	const pc = v => ( v > 0 ? '+' : '' ) + ( Math.round( v * 1000 ) / 10 ).toString().replace( '.', ',' ) + ' %';
	const out = [];
	if ( p.grip ) out.push( t( 'Haare' ) + ' ' + pc( p.grip ) );
	if ( p.power ) out.push( t( 'Võimsus' ) + ' ' + pc( p.power ) );
	if ( p.brake ) out.push( t( 'Pidurid' ) + ' ' + pc( p.brake ) );
	if ( p.top ) out.push( t( 'Võimsus' ) + ' ' + pc( p.top ) );
	if ( p.up ) out.push( t( 'Võimsus' ) + ' ' + pc( p.up ) );
	if ( p.mass ) out.push( t( 'Kaal' ) + ' ' + pc( - p.mass ) );
	if ( p.cda ) out.push( t( 'Õhutakistus' ) + ' ' + pc( p.cda / 0.42 ) );
	return out.join( '\n' );

}
