---
paths:
  - "src/tammsaare-ramp.js"
---

# Tammsaare tee footbridge

## The footbridge's spiral ramp (Kaardipatrull mxjky4q9, 17 Dec 2026)
- Mark mxjky4q9 (Martin, -808,3836, "viadukt ja jooned on vale"): the footbridge over Tammsaare tee (deck at x ~-782, z 3804..3846,
  kind 4, 3.8 m) is level at 34.0 m on the 1 m lidar (sheet 585541; road 27.5) and lands on the north on an oval ramp. The map had only
  the ring path on the ground, and the deck's last 8 m dived 6 m to the road level: a dark slope into a flat ring.
- src/tammsaare-ramp.js: outer wall face an ellipse 17.0 x 11.2 m round (-791.4, 3794.5), mound edge 13.75 x 6.9 m round
  (-791.3, 3794.1), both off the 2023 photo. Angles: x = cos, z = sin (z south). Bridge joint 57.7 deg with a level landing +-8 deg
  and no outer wall +-6.5 deg; ramp 65.7 -> 296 deg from 34.0 down to the opening's ground (~29.1, read at build); stairs -10 ->
  49.7 deg (0.16 m risers drawn, a slope for the wheels); the opening -64..-10 deg on the ground, no outer wall. Mound 33.0 at the
  centre, edge 0.9 m over the band. Walls solid (BVH), band driveable (world.ground / surface hooks).
- roads.js `DECK_LEVELS` (new): `( flat, kind ) => void` sets a deck piece's heights in place before the chunk is built (raster and
  drawing both follow). Here: kind 4 deck points within 9 m of the joint (-782.6, 3803.8) go up to 34.0.
- Main.js: `roads.own` (the ring path and hedge go), `placeClear` (lamps, trees), update / pending like the other places.
- Not done: the lines part of the mark (pakijooned on the photo looked right in earlier runs); the bridge's side faces are the
  generic dark deck body (real: light concrete).
