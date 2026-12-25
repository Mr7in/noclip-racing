---
paths:
  - "src/way-moves.json"
  - "scripts/bridges/dsm-section.py"
  - "scripts/bridges/phys-drive.py"
  - "scripts/paint/hand-hatch.json"
---
# The viaduct constitution: how a viaduct and its ramps are built

Martin, 24 Dec 2026, after two rounds on Haabersti's east ramps: "the joint throws the car into the air, one cannot drive there; look at the
pictures and at Mapillary's onboard photos, what the on-ramp and its barriers are like; there should be a constitution for how viaducts are built
at all. Traffic signs so that cars do not drive into the barriers, and the road markings, are all missing: build them."
A viaduct is compared with the real one and repaired. Each article has its measure; a viaduct is done when all hold.

## Sources, in this order
1. The 1 m lidar surface (DSM, `scripts/bridges/dsm-section.py`): the only one with a ramp and a deck on it at their real width. The 1 m bare
   ground (the game's own heights) is flat under a ramp that stands on a structure.
2. Mapillary (CC BY-SA): what a driver sees: railings, kerbs, lines, signs. The photo robot's pairs are in D1 (`robot_shots`, `pic` = photo left,
   game right; scripts/photo/README.md): `select img, target, x, z, h from robot_shots where x between .. and z between ..`. New photos need a
   signed-in robot session (`tallinn.racing/?robot`), which a cloud session does not have.
3. The Maa-amet orthophoto (`kaart.maaamet.ee/wms/fotokaart`, EESTIFOTO, 8 px a metre): noses, gores, chevrons.
4. Pictures Martin takes himself.
Not a source for an agent: Google Street View and Maps (Google's terms; claude/robotite-plaan-v2.md).

## Articles
1. **Width.** A ramp's carriageway is the real one between its kerbs, not the map's lane (OSM: one lane = 3.4 m). DSM sections every 25..30 m:
   the raised run is the ramp between its railings; the carriageway is that less 0.4 m a side.
2. **Axis.** The way's line lies in the middle of the raised run within 0.5 m. Where it drifts it is moved (way-moves.json `p`).
3. **Deck and ramp are one road.** At the joint the ramp's two faces meet the deck's two parapets, to 0.1 m. Measure the deck's slab against its
   own line first (`ext` = left, right): a slab 1 m to one side of the line means the ramp's line goes there too. **A ramp widened round its old
   line puts the deck's parapet end in its lane** (Haabersti, 24 Dec: 0.85 m inside, the car drove into it).
4. **Walls begin at the nose** and are as low as the ramp is there (way-moves.json `nose`). No wall begins a metre high, no ramp has an open edge.
5. **The edge is a kerb and a steel railing.** The wall ends 15 cm over the asphalt as a slanted kerb; on it a galvanised railing, posts every
   2 m, a hand rail and two rails, 0.95 m (`mats.brail`, one quad a segment). No concrete parapet on a ramp. A deck in `STEEL_DECKS` has the same
   railing on a 0.28 m kerb.
6. **Between its walls a street is street.** The raster (whole metre cells) is filled to the walls (`bankAt`, `lim`), and the wall holds the car
   0.3 m inside its own line, at the kerb. Else a wheel in the last 0.7 m before the wall stands by turns on the street and on the ground beside
   or under it, the box under the wheel jumps and the car is thrown a metre up.
7. **Nothing bare beside it.** Between a ramp's wall and the next carriageway lies what the photo shows, never ragged ground. A gap says article
   1 or 4 is broken; do not fill it with a rule of its own.
8. **Paint.** A solid edge line each side of ramp and deck, 0.45 m inside the kerb (hand-hatch.json `edge`); chevrons in the gore where a lane
   leaves for the ramp or joins from it (`tip`, `back` for a merge), where the orthophoto has them.
9. **Signs.** Where a railing's end stands between lanes that part, a blue disc says which side to pass (props 34 either side, 35 right;
   roads.js `HAND_SIGNS`). Signs that a photo shows go up as the photo shows them; these two kinds go up by rule.
10. **Cost.** Draw calls and triangles are counted at the place itself, gate.py with `PLACES` set to a point beside the ramp, on a build of main
    and one of the change. A point on the ramp is no measure when the change moves the car or the camera there (see below).
11. **Driven off the middle.** `phys-drive.py` over every lane on and under it: 0 stuck, fell, off, air. Then `WAYS=<ramp ids> EDGE=-1.6` (a line
    1.6 m in from each edge) at `SPEED=20`: no flight that the centre line does not have. `WHY=1` says what touched the car before a flight.
12. **The builder does not grade the look.** Pictures from Martin's angle, from the driver's seat and from above go to Martin or Gemini.

## Haabersti, the east ramps (24 Dec 2026)
- Ways 16171 (up) and 16426 (down), decks 16146 / 16353, the link lanes 16425 (to the up-ramp) and 16428 (from the down-ramp).
- DSM: the ramps are 6..7 m wide from their first metre; the decks' slabs lie 2.05 m left / 4.25 m right (16146) and 3.75 / 2.25 (16353) of the
  map's line. The map had 3.4 m lanes between walls, walls only from 0.9 m up.
- way-moves.json: 16171 `w` 5.3, its line 1.1 m to the right at the joint (0 at the nose); 16426 `w` 5.0, 0.75 m to the left at the joint;
  both `wide` (a ghost takes the wider half width) and `nose`. The deck ways are not moved: the lane line jogs at the joint, the surface does not.
- roads.js: `bank` walls (723 segments, 5.1 km map-wide) end at the kerb with the railing; `hold` 0.3 m; `bankAt` / `lim` in the raster.
- Paint: edge lines on both ramps and both decks, chevrons in the exit gore (x -5008..-4978) and the merge gore (x -5014..-5001).
- Signs: 34 at the up-ramp's north railing end, 35 at its south one.
- Measured: phys-drive -5268,1544,200: 24 drives through, 0 stuck / fell / off / air, 18 bumps of 0.1..0.27 m, all in the junction under the decks
  (as before). 2716,1356,150 (Ülemiste's walled ramps): 55 drives, 0 air. upright.py 2.1 m2. npm test.
- Cost beside the ramp (-5050,1392), against main 068e2c59: tier 0 291 -> 290 calls, 469 658 -> 470 332 triangles (+0.14 %); tier 4 331 -> 328,
  +0.1 %. On the ramp the gate reads +5.3 % on tier 0, but the car it places across the ramp is turned along it by the old walls in main and not
  in the change: the camera looks 44 degrees elsewhere (measured), so that number compares two views.

## What throws a car, learnt here
- A parapet's end inside the lane (article 3). The centre line drive did not see it: article 11.
- The raster's edge before a wall (article 6): on main, 0.4 m off the middle of the old ramp gave a flight of 0.2..1.4 s every 10..20 m.
- Still open, and not this place's: with the rest fixed a car that scrapes along a railing at speed still hops now and then (0.2..0.5 s). No wheel
  ground step and often no collision in that step; `vehicle.resolve` + `sim.write` on a contact, or the suspension's bump stop, are the suspects.
  It is the handling's work (handling.md), every wall in the game has it.
- The dev server of a worktree whose node_modules is a link: vite refuses the physics wasm ("outside of Vite serving allow list"), the car
  stands still and phys-drive reports every drive stuck. Start vite with a config that sets `server.fs.strict` false.

## Tried and dropped
- Filling strips of bare hard ground under 3 m wide near walled streets (ground-gaps.js): closed the teeth at the nose, laid 3 200 triangles in
  nine chunks on slits nobody saw. Articles 1 and 4 closed the teeth without it.
- Widening a ramp round its old line (the first version of today): article 3.

## Left at Haabersti
- The decks' lane (3.4 m) is not in the middle of its slab and the deck ways' lines are not moved (article 2 for the decks): paint and traffic
  follow the old line there.
- The west ramp (way 16212, two-way), the two-way deck 16422 (no edge lines yet) and the middle are not compared.
- The gores' chevrons are placed off the orthophoto to a few metres, between the game's own lane edges.
- No photo of the noses' real signs: the two discs stand by rule.
