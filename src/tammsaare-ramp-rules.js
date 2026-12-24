// tammsaare-ramp.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)


// The footbridge over Tammsaare tee and its spiral ramp (Kaardipatrull mxjky4q9, 17 Dec 2026: "viadukt ja jooned on vale").
// The real bridge crosses level at 34.0 m (1 m lidar, sheet 585541, the road under it at 27.5) and lands on the north side on an
// oval ramp: an earth mound inside a low inner parapet, a 3.5 m band of red paving between it and a high outer concrete wall,
// running from the bridge (south-east) west, round the north and down to the ground at the north-east opening, and a flight
// of stairs on the east side from the bridge straight down to the same opening (2023 photo, 10 cm). The map has only the
// ring path on the ground, and the deck's last 8 m dived 6 m down into it (a dark slope). Measured on the photo:
// outer wall's face an ellipse 17.0 x 11.2 m round (-791.4, 3794.5), the mound's edge 13.75 x 6.9 m round (-791.3, 3794.1).
export const C = [ - 791.4, 3794.5 ], AO = 17.0, BO = 11.2;

export const so = ( x, z ) => Math.hypot( ( x - C[ 0 ] ) / AO, ( z - C[ 1 ] ) / BO );

export const ownAt = ( x, z ) => so( x, z ) < 1;
export const clearAt = ( x, z ) => so( x, z ) < 1.08; // no lamps, benches, trees or hedges on the ramp
