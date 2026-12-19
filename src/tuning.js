// Tuning (19 Dec 2026, project doc claude/tuuning-skoop.md): which part opens how. A part opens once for the account and
// fits every car. Stage 1 (this file's first version) has the wheels and their XP levels; the other ways a part is won
// (part crates hidden in town, a circuit's record, a workshop's task, a Live city event) come with the later stages:
// until then those parts are in the garage to look at, with how they will be won.
import { WHEEL_IDS } from './wheels.js';

// src: xp (lv = the level), crate, track, shop, live. Martin's split, 19 Dec 2026: six wheels on levels, four in crates,
// three for circuits, two from workshops, one from the Live city.
export const WHEEL_UNLOCKS = {
	basket: { src: 'xp', lv: 2 }, tuner: { src: 'xp', lv: 7 }, apex: { src: 'xp', lv: 13 }, rotor: { src: 'xp', lv: 22 }, werk: { src: 'xp', lv: 33 }, tourer: { src: 'xp', lv: 41 },
	dish: { src: 'crate' }, infinity: { src: 'crate' }, comet: { src: 'crate' }, pony: { src: 'crate' },
	mesh: { src: 'track' }, oval: { src: 'track' }, sideways: { src: 'track' },
	rotary: { src: 'shop' }, trail: { src: 'shop' },
	stud: { src: 'live' },
};
export const SRC_NAME = { xp: 'XP', crate: 'Jupikast linnas', track: 'Ringraja rekord', shop: 'Töökoja ülesanne', live: 'Live linna sündmus' };
// the wheels in the garage's order: the level ones by level, then by how they are won
const ORDER = { xp: 0, crate: 1, track: 2, shop: 3, live: 4 };
export const WHEEL_ORDER = WHEEL_IDS.filter( id => WHEEL_UNLOCKS[ id ] ).sort( ( a, b ) => {

	const A = WHEEL_UNLOCKS[ a ], B = WHEEL_UNLOCKS[ b ];
	return ( ORDER[ A.src ] - ORDER[ B.src ] ) || ( ( A.lv || 0 ) - ( B.lv || 0 ) ) || WHEEL_IDS.indexOf( a ) - WHEEL_IDS.indexOf( b );

} );
// owned: a Set of part ids won in the game (crates, records, tasks, events); all: everything open (the tuning pack, a test)
export function wheelOpen( id, level, owned, all ) {

	const u = WHEEL_UNLOCKS[ id ];
	if ( ! u ) return false;
	if ( all || ( owned && owned.has( id ) ) ) return true;
	return u.src === 'xp' && level >= u.lv;

}
