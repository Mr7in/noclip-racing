import RING from './laitse-ring-data.json';
import RX from './laitse-rx-data.json';
import { kartTrack } from './kart-track.js';
import { TRACKS } from './track-rules.js';

// LaitseRallyPark (Hingu küla, Saue vald, by the Ääsmäe - Haapsalu road): its two tracks 1:1 (scripts/tracks/laitse.py; the class is src/kart-track.js).
// - the ring: the competition kart track south of the pits, the loop OpenStreetMap draws (1.05 km, asphalt)
// - rallycross: the twin track north of the pits, both lanes once (2.35 km), asphalt and gravel, under the viaduct and then over it
// Flags: Estonia and the game's teams (there is no Saue vald flag in src/flags.js yet; never Tallinn's out here).
const FLAGS = [ 'ee', 't0', 't1', 't2', 't3', 't4' ];
export const LaitseRing = kartTrack( RING, { id: 'laitse-ring', name: 'Laitse ringrada', board: 'LAITSE  RALLYPARK', flags: FLAGS, gw: 12, level: true,
	intro: 'LaitseRallyPark, ringrada: 1,05 km, 15 kurvi\nÄärekivi peale tohib sõita\nNeli ratast rajalt väljas: ring ei loe' }, TRACKS.laitseRing );
export const LaitseRx = kartTrack( RX, { id: 'laitse-rx', name: 'Laitse rallikross', board: 'LAITSE  RALLIKROSS', flags: FLAGS, gw: 15, level: true,
	intro: 'LaitseRallyPark, paarisrada: 2,35 km, asfalt ja kruus\nMõlemad rajad üks kord: viadukti alt läbi ja siis üle\nNeli ratast rajalt väljas: ring ei loe' }, TRACKS.laitseRx );
