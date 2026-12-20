// Tuning (19 Dec 2026, project doc claude/tuuning-skoop.md): which part opens how. A part opens once for the account and
// fits every car. Stage 1 (this file's first version) has the wheels and their XP levels; the other ways a part is won
// (part crates hidden in town, a circuit's record, a workshop's task, a Live city event) come with the later stages:
// until then those parts are in the garage to look at, with how they will be won.
import { WHEEL_IDS } from './wheels.js';
import { SPOILER_IDS } from './spoilers.js';

// src: xp (lv = the level), crate, track, shop, live. Martin's split, 19 Dec 2026: six wheels on levels, four in crates,
// three for circuits, two from workshops, one from the Live city.
export const WHEEL_UNLOCKS = {
	basket: { src: 'xp', lv: 2 }, tuner: { src: 'xp', lv: 7 }, apex: { src: 'xp', lv: 13 }, rotor: { src: 'xp', lv: 22 }, werk: { src: 'xp', lv: 33 }, tourer: { src: 'xp', lv: 41 },
	dish: { src: 'crate' }, infinity: { src: 'crate' }, comet: { src: 'crate' }, pony: { src: 'crate' },
	mesh: { src: 'track' }, oval: { src: 'track' }, sideways: { src: 'track' },
	rotary: { src: 'shop', n: 3 }, trail: { src: 'shop', n: 20 },
	stud: { src: 'live' },
};
export const SRC_NAME = { xp: 'XP', crate: 'Jupikast linnas', track: 'Ringraja rekord', shop: 'Töökojad', live: 'Live linna sündmus' };
// Spoilers (stage 2, 19 Dec 2026), Martin's split: three on levels, two in crates, one each for a circuit, a workshop, the Live city.
export const SPOILER_UNLOCKS = {
	duck: { src: 'xp', lv: 4 }, club: { src: 'xp', lv: 10 }, street: { src: 'xp', lv: 18 },
	touring: { src: 'crate' }, step: { src: 'crate' },
	attack: { src: 'track' }, twin: { src: 'shop', n: 8 }, circuit: { src: 'live' },
};
// the wheels in the garage's order: the level ones by level, then by how they are won
const ORDER = { xp: 0, crate: 1, track: 2, shop: 3, live: 4 };
const ordered = ( ids, U ) => ids.filter( id => U[ id ] ).sort( ( a, b ) => ( ORDER[ U[ a ].src ] - ORDER[ U[ b ].src ] ) || ( ( U[ a ].lv || 0 ) - ( U[ b ].lv || 0 ) ) || ids.indexOf( a ) - ids.indexOf( b ) );
export const WHEEL_ORDER = ordered( WHEEL_IDS, WHEEL_UNLOCKS ), SPOILER_ORDER = ordered( SPOILER_IDS, SPOILER_UNLOCKS );
// owned: a Set of part ids won in the game (crates, records, tasks, events); all: everything open (the tuning pack, a test)
export function wheelOpen( id, level, owned, all, U = WHEEL_UNLOCKS ) {

	const u = U[ id ];
	if ( ! u ) return false;
	if ( all || ( owned && owned.has( id ) ) ) return true;
	return u.src === 'xp' && level >= u.lv;

}

export const spoilerOpen = ( id, level, owned, all ) => wheelOpen( id, level, owned, all, SPOILER_UNLOCKS );

export { PART_FX, partFx, tunedSpec } from './part-fx.js';
import { PART_FX } from './part-fx.js';
// the aero parts: one of each kind, on or off per car (S.aero[ car ] = { splitter: 1, ... }); sources as the others
export const AERO = [
	{ id: 'splitter', name: 'Esisplitter' }, { id: 'skirts', name: 'Külgläved' },
	{ id: 'scoop', name: 'Kapoti õhuvõtt' }, { id: 'discs', name: 'Aerokettad' },
];
export const AERO_UNLOCKS = {
	splitter: { src: 'xp', lv: 6 }, skirts: { src: 'xp', lv: 12 },
	scoop: { src: 'shop', n: 5 }, discs: { src: 'shop', n: 12 },
};
export const aeroOpen = ( id, level, owned, all ) => wheelOpen( id, level, owned, all, AERO_UNLOCKS );

// a part's effect in words for the garage (until the PI of claude/autoklassid-pi-skoop.md is in: then its PI points)
export function fxText( id, t ) {

	const p = PART_FX[ id ]; if ( ! p ) return '';
	const pc = v => ( v > 0 ? '+' : '' ) + ( Math.round( v * 1000 ) / 10 ).toString().replace( '.', ',' ) + ' %';
	const out = [];
	if ( p.grip ) out.push( t( 'Haare' ) + ' ' + pc( p.grip ) );
	if ( p.power ) out.push( t( 'Võimsus' ) + ' ' + pc( p.power ) );
	if ( p.brake ) out.push( t( 'Pidurid' ) + ' ' + pc( p.brake ) );
	if ( p.cda ) out.push( t( 'Õhutakistus' ) + ' ' + pc( p.cda / 0.42 ) );
	return out.join( '\n' );

}
