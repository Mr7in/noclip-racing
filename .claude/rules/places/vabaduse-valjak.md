---
paths:
  - "src/vabaduse.js"
---

# Vabaduse väljak

## Vabaduse väljak (7 Dec 2026)
- Martin: the square, the Victory Column, Harjumägi's terrace, the glass hall and bus stop, Jaani kirik, the flags on Vabaduse väljak 10
  and Harju tänav's mouth done properly, plus a viewpoint in the middle ("Vabaduse väljak", the 20th view, index 19, looks at the column).
- src/vabaduse.js, all hand data in the file (OSM ways, the 1 m lidar sheet 588542, the 10 cm orthophoto 588542 of 2023; game x = E - 542000,
  z = 6589000 - N, so the orthophoto's pixel / 10 is the game coordinate). Jaani kirik is built from OSM's building:parts (hall 12 m walls and a
  19.5 m ridge, the nave's clerestory to 24, transept, apse, tower 29 m + spire to 48, buttresses, pinnacles); its map block is cut (CUTS).
- The terrace (21.35), the stairs (21 steps, a straight ramp in physics), the stair well of the passage (14.5) and the car park ramp in its trench
  (19.0 -> 13.4) lay their own ground: `ownY` hooks world.ground / surface, the world's ground is masked there (Malls.addMask: other places can
  add 1 m cells), the base map's pieces there are not drawn (roads.own), the OSM stair "bridge" structure is skipped (structures.js).
  Walls are built from both sides' heights (`wall()`), with a glass railing where the drop is over 1 m; all solid (closest / raycast hooks).
- The square's cover is one canvas texture over the whole place (16 px a metre: slabs, the dark band of the old bastion's outline, the strip of
  setts, the steps down to the glass hall) on a 1 m grid laid on the street surface. The banner is a texture too (Ukraine 10.2 m, Estonia
  15.3 m, 12.6 m high, 0.7 m in front of the facade so the photo facade's own blurry banner stays behind it).

## The Harjumägi stairs north of the terrace (Kaardipatrull mxmdzir1, 16 Dec 2026, night)
- Martin at Komandandi tee's dead end on Harjumägi (160,288): "siin peaks olema trepp". The 2023 orthophoto has a 26.8 x 4.8 m stair
  from the road's end east down to the square (x 166..194.4, z 280.6..285.6, three flights with landings at the lamp posts); the map
  had OSM's 2.4 m footway on the sloping ground and a patch of setts. Also the road (way 884) ran 0.4..1.8 m over the lidar from x 47
  to its end (24.25 at the top of the stairs, the map had 26.0).
- vabaduse.js `STAIRS2` / `ST2_P` (profile along x off the 1 m lidar's minimum under the trees: 24.3 -> landing 22.05 -> 21.0 -> 20.2
  -> the square's cover, its bottom set in build() from the game's own square level): ownY lays its ground, treads with a dark nosing
  every ~15 cm of rise, risers both faces, `wall()` along both sides (railing where the drop is over 1 m). The square's cover skips it.
- roads.js `ownWay`: a footway (kind 4+) lying 80 %+ on ground a place lays itself is not drawn (its raster stays).
- Way 884 in src/way-levels.json: rows by hand in way-levels.py FIX (map height kept at x 47).
- Checked: the mark's camera before / after, views from the square and down the stairs, W.ground along the stairs (0.0..0.3 m steps,
  no dip at the top), walls/check.py 110,265 (49 steps before and after), npm test.

## The square's cover is the square's own paving: `over` (map health flat, 22 Dec 2026, noon)
- flat.py: the biggest single place left in town was `Standard#ffffff+map` / roads.paving at 219,330, 285..565 m2 (square 0_0 read it in or out by whether the square was built when measured). buildSquare lays its
  cover on a 1 m grid 3.5 cm over what is drawn (`base` = world.ground); the base map's paved areas and raised pavements under it lie on their own grids, so the two crossed and the paving showed through the cover.
  A probe (a ray every metre: anything within 1 cm of the cover or over it) found 1 716 such cells.
- `coverCell` (module function, kept once): the cells buildSquare lays (the square, the lawn, the cells the terrace touches; not the well, trench, stairs or under the glass hall). `over` = those cells, in main.js's
  `roads.over` (the base map's areas go under it) and `roads.overSW` (roads.js `swOver`: raised pavement triangles by their middle, their kerbs broken where a point is on the cover; only this place asks it).
  The car stands on the cover itself (W.ground hook, `coverAt` on the cover's own triangles, once built): 3.5 cm higher than on the paving before.
- After: 1 716 -> 52 cells, all on the cover's rim (paving 1..8 cm over it at the well's east side, 194,294). 0_0: no place left on the square; lanes.py and holes.py 0 places there. Pictures before / after at 3 places
  (headless shows no flicker; nothing else changed). Before the square is built (650 m) the ground's class texture shows there instead of the paving. Test: invariants.mjs 29, 43; golden.json 2 places.

## The bus stop under the glass roof (23 Dec 2026; Martin: "peatus on katki ja valesti tehtud")
- The well's south end is open to the pavement by steps (`pitY`, `PIT_H`, `PIT_S`); a 46 m glass canopy stands at the kerb (`STOP_S`), a triangular glass roof over the street's other side. `ownAt` takes `pitY` in, so the
  base map's footways are not drawn over the steps.
- The map's terrain drops to the floor 2..3 m south of the real edge: `stopY` / `STOP_EDGE` lay the stop's pavement over that strip (ground, surface, `ownAt`, paving in buildHall). The floor's cells go to the wall even past the
  square's outline (`coverCell`), else the sea shows through.
