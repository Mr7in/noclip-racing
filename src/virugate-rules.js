// virugate.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)


// The Viru gate (Kaardipatrull mxmdvche, 17 Dec 2026: "Viru tänava algus on teistsugune, vaata pilte"): the two round towers
// with their red tiled cone roofs that stand either side of Viru tänav where it enters the Old Town were missing (the city's
// building model has no such shapes there; the square ran straight into the street). Measured on the 1 m lidar (sheet 588542):
// the square at 7.0 m, the north tower's eaves ~11 m over it and its apex 16 m, the south one's 10.5 / 15 m, both 2.9..3.0 m
// in radius; the street between them (8.8 m clear) and the 2.4 m path south of the south tower stay free. Solid for the car.
export const TOWERS = [
	{ x: 576.0, z: 5.3, r: 2.9, eave: 11.0, apex: 16.0 },
	{ x: 573.4, z: 20.0, r: 3.0, eave: 10.5, apex: 15.0 },
];

export const clearAt = ( x, z ) => TOWERS.some( T => Math.hypot( x - T.x, z - T.z ) < T.r + 0.6 ); // no lamps, benches or trees in a tower
