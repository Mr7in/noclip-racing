// The race against the train (Martin, 26 Dec 2026: "Elroni rongi jälitada ... mõtle sinna ka mingisugune challenge välja"): three sprints from one railway stop to another while a train of
// the race's own does the same, with every halt between. They are sprints (modes.js startSprint: the way is free, the board, the ghost and the results are a sprint's); the train's time is
// the one to beat. On these the rails and the platforms count as road. No scene here: scripts/rail/race-test.mjs. .claude/rules/places/railway.md, "Against the train".
import { LINES, tripOf, along } from './railway-rules.js';

// a: the start on a street by the stop [ x, z, height, heading ], b: the finish; train: its line and the stops' names
export const RACES = [
	{ id: 'sprint.rong1', name: 'Elron: Tondi - Nõmme', a: [ - 308.8, 2921.9, 22.1, - 0.32 ], b: [ - 2870.6, 5663.2, 50.3 ], train: { line: 'wo', from: 'Tondi', to: 'Nõmme' } },
	{ id: 'sprint.rong2', name: 'Elron: Saue - Keila', a: [ - 10844.3, 12567.4, 36, - 0.73 ], b: [ - 18188.6, 14662.3, 36.1 ], train: { line: 'wo', from: 'Saue', to: 'Keila' } },
	{ id: 'sprint.rong3', name: 'Elron: Lagedi - Ülemiste', a: [ 10937.2, 4068.9, 39.2, - 2.37 ], b: [ 3323.3, 1491.2, 43.2 ], train: { line: 'ei', from: 'Lagedi', to: 'Ülemiste' } },
].map( R => ( { ...R, air: Math.round( Math.hypot( R.b[ 0 ] - R.a[ 0 ], R.b[ 1 ] - R.a[ 1 ] ) ) } ) );

// the train's run: { L, T: its seconds from the first stop to the last, s0, s1 }; null until the lines are there
export function trip( S ) { if ( ! S || ! S.train || ! LINES.length ) return null; return S.trip || ( S.trip = tripOf( S.train.line, S.train.from, S.train.to ) ); }
export const trainTime = S => { const q = trip( S ); return q ? q.T : null; };
// where it is after t seconds: [ s, speed ]
export const trainAt = ( S, t ) => along( trip( S ), Math.max( 0, t ) );
// how far it still has to go, metres
export const trainLeft = ( S, t ) => { const q = trip( S ); return q ? q.s1 - along( q, Math.max( 0, t ) )[ 0 ] : null; };
