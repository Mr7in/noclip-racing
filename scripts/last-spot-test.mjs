// The place the game opens at (src/last-spot.js). Run: node scripts/last-spot-test.mjs (npm test)
import { readSpot, takeSpot, spotMoved } from '../src/last-spot.js';
let bad = 0; const ok = ( c, w ) => { console.log( c ? 'ok  ' : 'FAIL', w ); if ( ! c ) bad ++; };
const car = { x: 10.123, y: 5, z: - 3, yaw: 1.234, contacts: 4, up: 1, sinking: false, race: false, street: 4.4 };
ok( JSON.stringify( takeSpot( car ) ) === '[10.12,5,-3,1.23]', 'a standing car is kept' );
ok( takeSpot( { ...car, y: - 6 } ), 'a car park underground is kept in free driving' );
ok( ! takeSpot( { ...car, contacts: 1 } ), 'not in the air' );
ok( ! takeSpot( { ...car, up: - 1 } ), 'not on its roof' );
ok( ! takeSpot( { ...car, sinking: true } ), 'not in the water' );
ok( ! takeSpot( { ...car, x: NaN } ), 'not a broken position' );
ok( takeSpot( { ...car, race: true } ), 'a race on the street is kept' );
ok( ! takeSpot( { ...car, race: true, street: null } ) && ! takeSpot( { ...car, race: true, y: 40 } ), 'a race\'s own deck is not' );
ok( readSpot( [ 1, 2, 3, 4 ] ).z === 3, 'what was kept is read' );
ok( ! readSpot( null ) && ! readSpot( [ 1, 2, 3 ] ) && ! readSpot( [ 1, null, 3, 4 ] ) && ! readSpot( 'x' ), 'nothing or rubbish: the default place' );
ok( ! readSpot( [ 1, 2, 3, 4 ], () => false ), 'outside the play area: the default place' );
ok( spotMoved( null, [ 0, 0, 0, 0 ] ) && ! spotMoved( [ 0, 0, 0, 0 ], [ 0.1, 0, 0, 0 ] ) && spotMoved( [ 0, 0, 0, 0 ], [ 1, 0, 0, 0 ] ), 'written only when the car moved' );
process.exit( bad ? 1 : 0 );
