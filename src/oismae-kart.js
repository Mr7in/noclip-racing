import D from './oismae-kart-data.json';
import { kartTrack } from './kart-track.js';
import { TRACKS } from './track-rules.js';

// Õismäe kardirada (Paldiski mnt 229a): the real outdoor kart track, 1:1 (scripts/tracks/oismae-kart.py). The class itself is src/kart-track.js.
export const OismaeKart = kartTrack( D, { id: 'oismae-kart', name: 'Õismäe kardirada', board: 'ÕISMÄE  KARDIRADA',
	intro: 'Õismäe kardirada: 700 m, 12 kurvi\nÄärekivi peale tohib sõita\nNeli ratast rajalt väljas: ring ei loe',
	lights: [ [ 535369.1, 6585655 ], [ 535449, 6585640 ], [ 535420, 6585622.5 ], [ 535304.4, 6585648 ], [ 535277.5, 6585635 ], [ 535472.9, 6585589.4 ] ] }, TRACKS.oismae );
