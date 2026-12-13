// A tyre wall brushed at a shallow angle must come apart, not stop the car like a stone wall (Martin, 13 Dec 2026).
// node scripts/tyrewall-test.mjs  (exits 1 on a miss)
import { Vehicle, CAR_SPECS, ASSIST_PRESETS } from '../src/vehicle.js';
import { loadJolt, JoltSim } from '../src/jolt-vehicle.js';
await loadJolt();
const DT = 1 / 60;
let posts = [];
const world = { ground: () => 0, height: () => 0, groundNormal: ( x, z, y, o ) => o.set( 0, 1, 0 ), surface: () => 1, inBush: () => 0, closest: () => null,
	treesNear: ( x, z, r, o ) => { o.length = 0; for ( const p of posts ) if ( ! p.fallen && Math.abs( p.x - x ) < r && Math.abs( p.z - z ) < r ) o.push( p ); return o; },
	fellTree: ( t, dx, dz, sp ) => t.fell( dx, dz, sp ) };
const sim = new JoltSim( null );
const ctl = () => ( { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true } );
const mk = id => { posts = []; const v = new Vehicle( world ); v.model = 'drive'; sim.v = v; sim.built = null; v.sim = sim; v.setSpec( CAR_SPECS.find( c => c.id === id ) ); v.setAssist( { ...ASSIST_PRESETS.medium, box: 'auto' } ); v.place( 0, 0, 0 ); for ( let i = 0; i < 90; i ++ ) v.update( DT, ctl() ); return v; };
let fail = 0;
const check = ( ok, msg ) => { console.log( ( ok ? '  ok   ' : '  FAIL ' ) + msg ); if ( ! ok ) fail ++; };
// a wall of stacks 0.7 m apart, 40 m long, standing `deg` degrees off the car's path, met at `kmh`
for ( const [ kmh, deg ] of [ [ 25, 8 ], [ 40, 5 ], [ 60, 10 ], [ 90, 20 ], [ 60, 90 ], [ 14, 30 ] ] ) {

	const v = mk( 'rally' ), c = ctl();
	c.throttle = 1; let t = 0; while ( v.speed * 3.6 < kmh && t < 30 ) { v.update( DT, c ); t += DT; }
	const sp = Math.hypot( v.vel.x, v.vel.z ), fx = v.vel.x / sp, fz = v.vel.z / sp, a = deg * Math.PI / 180;
	// the wall starts 6 m ahead and crosses the path at the angle
	const wx = fx * Math.cos( a ) - fz * Math.sin( a ), wz = fz * Math.cos( a ) + fx * Math.sin( a );
	const ox = v.pos.x + fx * 6 - wx * ( deg > 45 ? 20 : 2 ), oz = v.pos.z + fz * 6 - wz * ( deg > 45 ? 20 : 2 );
	for ( let s = 0; s < 40; s += 0.7 ) { const p = { type: - 1, solid: false, x: ox + wx * s, z: oz + wz * s, y: 0, h: 1.3, r: 0.34, fallen: false, loss: 0.035, tyres: true, fell() { p.fallen = true; } }; posts.push( p ); }
	const v0 = v.speed * 3.6, sx0 = v.pos.x, sz0 = v.pos.z; let min = v0;
	c.throttle = 0.5;
	for ( let i = 0; i < 150; i ++ ) { v.update( DT, c ); min = Math.min( min, v.speed * 3.6 ); }
	const down = posts.filter( p => p.fallen ).length;
	// did it get to the far side of the wall line?
	const far = ( x, z ) => ( x - ox ) * - wz + ( z - oz ) * wx, side = far( v.pos.x, v.pos.z ) * Math.sign( far( sx0, sz0 ) ) * - 1;
	check( down >= 2 && min > v0 * 0.55 && Number.isFinite( v.pos.x ), `${kmh} km/h at ${deg} deg: ${down} stacks knocked, slowest ${min.toFixed( 0 )} of ${v0.toFixed( 0 )} km/h, ${Math.abs( side ).toFixed( 1 )} m ${side > 0 ? 'through' : 'short of'} the wall line` );

}

process.exit( fail ? 1 : 0 );
