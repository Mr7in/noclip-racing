// silja.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)


// Silja Europa at the D-terminal's west berth (Martin, 6 Dec 2026): stern to the berth's linkspan, the stern door down, and
// the car deck open to drive into. Measured off the 10 cm orthophoto: the stern's middle at x 1697 z -837, the ship's axis
// 71 degrees (bow to the north-north-east), the linkspan straight aft of it onto the quay.
// The real ship (Meyer Werft 1993, 201.8 x 32.6 m, 932 lane metres, about 340 cars): the car deck runs through decks 3 and 4
// in the middle of the hull, crew cabins along both sides, a stern door with a ramp. Here: one deck 21 m wide and 5 m high
// from the stern to 140 m forward, yellow lane lines, frames, deck beams and strip lights, the hoistable deck panels along
// both sides, a bulkhead with the stair doors forward.
// The model's own hull is cut away inside that box and at the stern door by a test in its shader (ship frame, see clip()).

// the model's hull is 31.8 m wide (its 42 m include the bridge wings), so it is not squeezed; its transom is at x -95.4
export const SILJA = { x: 1728.1, z: - 927.2, hd: 71.0, squeeze: 1 };
export const STERN = - 95.4;

// ship frame (x along the bow, z across, real metres) -> world, without an instance (the course is planned before the ship is built)
export function shipW( lx, lz ) {

	const h = SILJA.hd * Math.PI / 180, c = Math.cos( h ), s = Math.sin( h );
	return [ SILJA.x + lx * c + lz * s, SILJA.z - lx * s + lz * c ];

}
