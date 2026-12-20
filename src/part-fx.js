// What a tuning part does to the car (tuning.js re-exports it). No imports: scripts/pi/parts.mjs measures it under node.
// ---- what a part does to the car (Martin, 20 Dec 2026: wings and aero parts change the driving and the PI, a small effect
// inside the 15 % cap; wheels and stance stay looks only). The game has no downforce of its own: its share is in `grip`
// (vehicle.js), so a wing's downforce is a little more grip and a little more drag (cda). Each number is a fraction of the
// car's own value. All of them together stay under the cap: the most a car can carry (the biggest wing, splitter, skirts,
// scoop, discs) is grip +4.6 %, power +2 %, brakes +6 %, top speed down about 2 % from the drag.
//   grip: tyre grip, cda: added drag (absolute, the cars have 0.36..0.58), power: engine power, brake: brake force
export const PART_FX = {
	// wings: the big ones press more and drag more
	duck: { grip: 0.006, cda: 0.004 }, club: { grip: 0.012, cda: 0.01 }, street: { grip: 0.015, cda: 0.012 }, touring: { grip: 0.018, cda: 0.014 },
	step: { grip: 0.02, cda: 0.016 }, twin: { grip: 0.024, cda: 0.02 }, attack: { grip: 0.03, cda: 0.026 }, circuit: { grip: 0.03, cda: 0.024 },
	// aero parts (aero.js)
	splitter: { grip: 0.008, cda: 0.003 }, skirts: { grip: 0.004, cda: - 0.004 }, scoop: { power: 0.02, cda: 0.003 }, discs: { brake: 0.06 },
	// engine parts (20 Dec 2026, Martin: every part in three stages, Street, Sport, Race): `<kind><stage>`, one stage of a kind
	// on a car at a time. A stage is the whole effect, not added to the one before it.
	//   top: torque from mid revs up, up: torque high in the revs, lag: how much slower the boost comes (a bigger turbo),
	//   mass: weight off, stop: tyre grip along the road while braking (bigger, cooler brakes alone do little: the tyre is the limit)
	turbo1: { top: 0.02, lag: 0.05 }, turbo2: { top: 0.04, lag: 0.14 }, turbo3: { top: 0.06, lag: 0.25 },
	exhaust1: { up: 0.01 }, exhaust2: { up: 0.02 }, exhaust3: { up: 0.03 },
	ecu1: { power: 0.01 }, ecu2: { power: 0.02 }, ecu3: { power: 0.03 },
	weight1: { mass: 0.013 }, weight2: { mass: 0.026 }, weight3: { mass: 0.04 },
	tyres1: { grip: 0.01 }, tyres2: { grip: 0.02 }, tyres3: { grip: 0.03 },
	brakes1: { brake: 0.02, stop: 0.015 }, brakes2: { brake: 0.04, stop: 0.03 }, brakes3: { brake: 0.06, stop: 0.05 },
};
// the effect of a set of fitted parts, summed (ids of PART_FX)
export function partFx( ids ) {

	const f = { grip: 0, cda: 0, power: 0, brake: 0, top: 0, up: 0, lag: 0, mass: 0, stop: 0 };
	for ( const id of ids ) { const p = PART_FX[ id ]; if ( p ) for ( const k in p ) f[ k ] += p[ k ]; }
	return f;

}
const ramp = ( x, a, b ) => Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) );
// the car's data with its fitted parts in it: what the physics gets (main.js selectCar; drive.js reads brakeK, powerK, stopK,
// spoolK; the turbo and the exhaust are in the torque curve itself). The car's own data never changes.
export function tunedSpec( spec, ids ) {

	if ( ! ids.length ) return spec;
	const f = partFx( ids ), out = { ...spec, grip: ( spec.grip || 1 ) * ( 1 + f.grip ), cda: ( spec.cda || 0.4 ) + f.cda, powerK: 1 + f.power, brakeK: 1 + f.brake, tuned: ids.slice() };
	if ( f.mass ) out.mass = spec.mass * ( 1 - f.mass );
	if ( f.stop ) out.stopK = 1 + f.stop;
	if ( f.lag && spec.turbo ) out.spoolK = 1 - f.lag;
	if ( f.top || f.up ) out.curve = spec.curve.map( ( [ r, q ] ) => [ r, q * ( 1 + f.top * ramp( r / spec.limit, 0.25, 0.55 ) + f.up * ramp( r / spec.limit, 0.45, 0.8 ) ) ] );
	return out;

}
