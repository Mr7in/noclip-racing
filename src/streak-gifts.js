// What every day of the daily streak gives besides XP (Martin, 26 Dec 2026: "there may be no empty days: a rim, a colour, a livery, a
// decal, an upgrade; the milestones are cars"). The cars are in streak-core.js MILES. A gift opens from the furthest day ever reached,
// as the cars do, once for the account and for every car. No DOM here: node reads it (scripts/streak-test.mjs).
//   kind: paint, wrap, sticker (car-look.js), wheel (wheels.js, the file wheels2.glb).
// Only things the game had nowhere before (Martin, the same day: no parts that are there already, new wheels off Sketchfab)
export const GIFTS = {
	1: [ 'wheel', 'sixer' ], 2: [ 'paint', 'matt' ], 4: [ 'wheel', 'vault' ], 5: [ 'sticker', 'gull' ], 6: [ 'wrap', 'stripes' ],
	8: [ 'wheel', 'bronze' ], 9: [ 'paint', 'candy' ], 10: [ 'wheel', 'retrofan' ], 11: [ 'wrap', 'check' ], 12: [ 'sticker', 'sprat' ], 13: [ 'wheel', 'cyclone' ],
	15: [ 'paint', 'pearl' ], 16: [ 'wheel', 'monolith' ], 17: [ 'wrap', 'shards' ], 18: [ 'sticker', 'bloom' ], 19: [ 'wheel', 'tenner' ], 20: [ 'paint', 'chrome' ],
	22: [ 'wheel', 'blade' ], 23: [ 'wrap', 'est' ], 24: [ 'wheel', 'goldstar' ], 25: [ 'paint', 'flip' ], 26: [ 'sticker', 'crown' ], 27: [ 'wrap', 'topo' ], 28: [ 'wheel', 'goldlace' ], 29: [ 'paint', 'gold' ],
};
export const DUP_XP = 300; // a day walked twice (after a fall back) has its gift already: XP in its place
export const giftAt = d => { const g = GIFTS[ d ]; return g ? { d, kind: g[ 0 ], id: g[ 1 ] } : null; };
const DAY = {}; for ( const d in GIFTS ) DAY[ GIFTS[ d ].join() ] = + d;
export const giftDay = ( kind, id ) => DAY[ kind + ',' + id ] || 0;
let hi = () => 0;
export const setGiftDays = f => { hi = f; };
export const giftHi = () => hi();
export const giftOpen = ( kind, id ) => { const d = giftDay( kind, id ); return d > 0 && hi() >= d; };
