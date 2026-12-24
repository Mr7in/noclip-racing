---
paths:
  - "src/way-moves.json"
  - "scripts/bridges/dsm-section.py"
  - "scripts/bridges/phys-drive.py"
---
# Viaducts: how one is built

## The rules (Martin, 24 Dec 2026)
Martin put the game's picture of Haabersti's east on-ramp (from the Zoo side) beside the real one: "the edges are hairy, the road is
crooked, the side barriers look broken; make rules from this for how a viaduct is built." A viaduct is compared with the real one and
repaired; these are the rules the repair follows. Each has its measure.

**Sources, in this order.** (1) The 1 m lidar surface (DSM: `scripts/bridges/dsm-section.py`), the only one that has a ramp and a deck
on it with their width. The 1 m bare ground (the game's own heights) is flat under a ramp that stands on a structure. (2) The Maa-amet
orthophoto (`kaart.maaamet.ee/wms/fotokaart`, EESTIFOTO; ask 8 px a metre) for noses, rails, paint, what lies beside the ramp.
(3) Pictures Martin takes himself. Not a source for the agent: Google Street View and Maps (Google's terms; claude/robotite-plaan-v2.md).
Mapillary needs a signed-in robot session (worker `/api/robot/mly`).

1. **Width.** A ramp's carriageway is the real one between its kerbs, not the map's lane (OSM: one lane = 3.4 m). Cut the DSM across
   the way every 25..30 m; the raised run is the ramp between its rails, the carriageway is that less 0.4 m a side.
2. **Axis.** The way's line lies in the middle of that raised run within 0.5 m, and is straight where the run is straight. A line that
   drifts is moved (way-moves.json `p`), deck and ramp together: they share a vertex.
3. **Walls begin at the nose.** A ramp's walls start where it leaves the ground and are as low as it is there. No wall begins a metre
   high, no ramp has an open edge. (The map build walls a ramp only from 0.9 m up: way-moves.json `nose`.)
4. **The edge is a kerb and a steel rail.** The wall's face ends 15 cm over the asphalt as a slanted kerb; over it a steel beam at
   0.47..0.8 m. No concrete parapet slab on a ramp. The car is held as before (`rwb`, 0.95 m).
5. **Nothing bare beside it.** Between a ramp's wall and the next carriageway lies what the photo shows (asphalt, a kerbed strip, lawn),
   never ragged ground. A gap there says rule 1 or 3 is broken; do not fill it with a rule of its own (tried: see below).
6. **Deck and ramp are one road.** Same carriageway width, same edge and rail across the joint, the lane in the middle of the slab.
7. **Paint.** An edge line each side of the ramp's lane; chevrons in the gore before each nose (scripts/paint/hand-hatch.json).
8. **It costs nothing.** As many triangles and draw calls as before (the freeze, map-constitution.md): measured at the place itself with
   gate.py's `PLACES` set to a point on the ramp and one beside it, on a build of main and one of the change.
9. **Checked by driving and by eye.** `phys-drive.py` over every lane on and under it (0 stuck, fell, off, air), `upright.py`, a
   picture from Martin's camera and one from above beside the orthophoto. The builder does not grade the look: Martin or Gemini does.

## Haabersti, the east ramps (24 Dec 2026)
- Ways 16171 (up) and 16426 (down), decks 16146 / 16353. DSM across 16171 at five stations: the ramp is 6..7 m wide round the map's
  line (middle +0.5 m at the nose, -0.5 m at 88 m), from its first metres on (0.5 m up at -5046). The map had a 3.4 m lane between
  walls 3.8 m apart, walls only from -5058 (0.9 m up, a metre of parapet at once), and pale teeth of ground beside the first 25 m.
- src/way-moves.json: both ways `w` 5.2, `wide` (a ghost takes the wider half width too), `nose`. roads.js `wayMoves`: the walls go out
  with the edges (as before), their `room` with them; `nose` adds a wall segment each side along every stretch of the way that has none
  within 1.2 m, top at the way, foot at the lowest foot of the way's own walls.
- roads.js, the map's walls (`rw`) that hold a street up (`bank`: top over foot, no abutment), map-wide (723 segments, 5.1 km): the face
  ends at the kerb, slanted coping from the asphalt, one `rail` quad for the beam; the face under the ramp is not drawn. Three quads a
  segment as before.
- Tried and dropped: filling strips of bare hard ground under 3 m wide between two drawn surfaces near walled streets (ground-gaps.js).
  It closed the teeth but laid 3 200 triangles in nine chunks on slits nobody saw. Rules 1 and 3 closed the teeth without it.
- Measured: phys-drive -5268,1544,200: 24 drives, all through, 0 stuck / fell / off / air (16 bumps of 0.1..0.27 m, all in the junction
  under the decks at -5265..-5276, as before). upright.py 1.9 m2. Gate at the place against main 068e2c59: beside the ramp tier 0
  291 -> 289 calls, 469 658 -> 469 182 triangles; on the ramp 363 -> 363 calls, 511 282 -> 512 204 (+0.2 %: the base map's carriageway
  is cut along the wider way); tier 4 no more. The gate's three places: no change on tier 0. npm test.
- The dev server for a worktree whose node_modules is a link: vite refuses the physics wasm ("outside of Vite serving allow list"), the
  car then stands still and phys-drive reports every drive stuck. Start it with a config that sets `server.fs.strict` false.

## Left at Haabersti
- Rule 6: the decks' slabs lie 1.1 m to one side of their lane (`ext` 2.05 / 4.25; the DSM agrees with the slab, the lane should sit in
  its middle), so at the joint the ramp's left kerb stands 0.75 m outside the deck's parapet. Decks still have the concrete parapet.
- Rule 7: no chevrons yet (photo: two gores east of the noses, about -5010..-4990, 1373..1381 and 1399..1410).
- The west ramp (way 16212, two-way, 8.8 m in way-moves) is not measured. The west end and the middle are not compared yet.
- A pale bit of ground a metre across by the north wall near -5046,1401.
