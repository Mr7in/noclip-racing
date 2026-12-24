// The purpose-built tracks' rules for the street builder (src/kart-rules.js), each from its data alone: no scene, no mesh. The classes (src/kart-track.js through
// oismae-kart.js, laitse.js, jaanimae.js, vasalemma.js, speedway.js) are handed the same object, so a place is asked of one raster wherever the question comes from.
import OISMAE from './oismae-kart-data.json';
import RING from './laitse-ring-data.json';
import RX from './laitse-rx-data.json';
import JAANIMAE from './jaanimae-data.json';
import VASALEMMA from './vasalemma-data.json';
import SPEEDWAY from './speedway-data.json';
import { kartRules } from './kart-rules.js';

// the second argument: the map's own streets do not move the ground under the track (Laitse's viaduct, the two gravel tracks with their own ground)
export const TRACKS = { oismae: kartRules( OISMAE, false ), laitseRing: kartRules( RING, true ), laitseRx: kartRules( RX, true ), jaanimae: kartRules( JAANIMAE, true ), vasalemma: kartRules( VASALEMMA, true ), speedway: kartRules( SPEEDWAY, false ) };
// (Jaanimäe and Vasalemma add their own to the lap's rules: src/jaanimae-rules.js, src/vasalemma-rules.js; src/place-rules.js asks those)
