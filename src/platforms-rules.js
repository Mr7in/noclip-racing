// platforms.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import D from './platforms-data.json';


// Balti jaam's platforms (Martin, 23 Dec 2026: "ehita korralikult välja rongide perroonid"): the slabs stand 0.55 m over the rails. Drawn by the landmark 'perroonid'
// (scripts/landmarks/town3.py, which writes src/platforms-data.json: [ s0, s1, t0, t1, height at s0, at s1 ] along the tracks), driven on here: the ground is the slab's
// top, and within half a metre of its edge a ramp a wheel can climb. The map's own lamps on them go (clearAt).
export const [ UX, UZ ] = ( l => D.u.map( v => v / l ) )( Math.hypot( ...D.u ) ), EDGE = 0.5;
export const near = ( x, z ) => x > - 640 && x < - 100 && z > - 520 && z < - 80;
export const clearAt = ( x, z, m = 3 ) => { if ( ! near( x, z ) ) return false; const s = x * UX + z * UZ, t = z * UX - x * UZ; return D.P.some( p => s > p[ 0 ] - m * 3 && s < p[ 1 ] + m && t > p[ 2 ] - m && t < p[ 3 ] + m ); };
