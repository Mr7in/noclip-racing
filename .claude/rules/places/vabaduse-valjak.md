---
paths:
  - "src/vabaduse.js"
  - "src/vabaduse-park.js"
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

## The underground car park, its real way in, the bastion's face, Harju tänav to Raekoja plats (23 Dec 2026)
Martin: "ehita kogu Vabaduse väljak uuesti koos bastioni müüridega, maa-alune parkla (vaata, kus see korrektne sissesõit on), Harju mägi koos bastioni seintega,
Harju tänav kuni Raekoja platsini". His direct order for a landmark; the freeze (map-constitution 1) was red, the car park is drawn only for a car in it or by its trench.
- Sources: the architects' plans (eestiarhitektuur.ee/projekt/freedom-square, `..._06_plan-underground.jpg`, `..._07_plan-ground.jpg`), the 10 cm orthophoto 2023, the 1 m lidar
  (588542, 589542), OSM (parking 262407802 `underground`, its aisle 392363165 `tunnel`, city_wall 48719924, the park's retaining walls, Harju 60100466 / 830713101, Kullassepa 8075184).
- **The way in is in Kaarli pst**, not under the column: an open trench along the south rim of the glass triangle, mouth at its WEST end (lidar 18.5 at x 213 down to 14.6 at
  x 250), portal at the east end under the island's nose, then north under the street and the east strip (OSM's aisle) into the hall. `src/vabaduse-park.js`: `RAMP` / `rampY`
  (always: open to the sky, the world's ground masked by `rampCells`, the map's lidar walls there dropped by walls.js `setWallGoneCity`), `PARK` / `parkY` (only for something
  under the slab: `yRef < ceilY + 0.25` in the W.ground hook, so the square, the street and the stop over it are untouched), `roads.ceiling` for the camera (`hookRoads`),
  the slab in `roofMesh` for the camera's ray only (a car on the square is 1 m over it: not in the body's BVH).
- Inside: MeshBasic materials (no sun down there), one floor picture (bays 2.5 x 5 m, arrows), board-marked concrete, the Ingeri bastion's face in limestone along the west
  wing (photos), columns, ducts, lamp strips; all in `parkGroup`, shown for a car or camera under 17.2 m or within the trench's box (`update( dt, x, z, y, camY )`).
- **Guesses** (no source): floor 14.2 m and clear height 2.6 m (portal sign: 2,4 m), the hall's exact outline (x 199..265.5, z 287 to 2.5 m short of the south stairs' top
  edge, the west wing under the paving before the bastion), where columns and bay rows stand, no parked cars, no stairs or lifts up, the lanterns on Harju tänav (one every 24 m).
- What was the "car park ramp in its trench" under the column since 7 Dec is the open court before the bastion's face (lidar: gravel 14.8, the slot to 13.2): limestone on
  the hill's side, no portal, no yellow line. `BASTION`: the face on along the car park at the hill's foot (OSM city_wall; top 22.3 off the lidar to x 145, a guess further west).
- The square's picture: slabs 1.2 x 3 m (the architects' figure), the dark strip along the east edge with six tree boxes (orthophoto) and benches, the sunken end as a plain
  slope (west) and pale steps (east of `STAIR_X`).
- Harju tänav: the setts strip now runs the whole OSM axis to Raekoja plats (3.6 m either side, 2.5 m in Kullassepa; `onHarju` keeps props off all of it), the park's
  retaining walls from OSM (`RUINS`, 17 ways; from under the lower side to 0.75 m over the higher).
- Checked: W.ground every 0.25 m from the street down the trench, round the bay, along the lane, through the hall into the west wing: largest step 0.04 m, nothing solid in
  the lane (0.7 m over the floor, 0.9 m reach); the square, the stop and the street above read as before; roads.ceiling 16.8 below, none above; npm test. Pictures from the
  headless page only, by the agent that built it. **Not done:** driven with the game's physics, FPS on a device, the draw count at the square itself (the gate's three places
  do not see it), an independent judge, pictures beside photos of the same views.
- Open: Harjumägi itself is still the map's terrain (only the bastion's two faces are by hand); the west part of the square (tents on the 2023 photo) has no furniture; the
  pedestrian passage, its shops and the exhibition hall under the south stairs are not built; the terrace's outline is the old one.

## The trench's old way, a dark car park (23 Dec 2026, evening; Martin: "vana tee on jäänud, mingi no-clip toimub seal", "parkla on liiga üle valgustatud")
- The map's own service way down the ramp (kind 3, 4.5 m, 201.5,425 -> 251.4,416.7) was still drawn, level at the street's height over the trench: the car drove through it.
  roads.js `goneWay( flat, kind )` (set in main.js to vabaduse-park.js `rampWay`) takes a car way out of the chunk data whole; `over` / `overSW` now take the base map's
  paving and raised pavements off the trench too (`rampOver`). The strips outside the walls are square to them (they were pushed out from the trench's middle, so the south
  one was a sliver); an asphalt apron lies before the mouth.
- Light: the floor's picture is dark with a pool under every lamp (`lamps()`, one list for the pools, the fittings and the cones), walls, columns, ducts and the slab are
  dim, a faint additive cone hangs under each fitting, and the slab casts the sun's shadow, so the car is not sunlit down there. Still MeshBasic: no real lights.
- Checked: the way in from the street to the west wing again (largest step 0.14 m at the mouth, nothing solid in the lane), pictures of the mouth, the trench from above
  and the hall (headless, by the builder). Not done: driven with the physics, the car's own look in the dark seen in the game.

## A secret car in the west wing (23 Dec 2026)
- Martin: the A-team's GMC Vandura hidden in the car park. src/secret.js SPOTS `vandura`: the bay from x 178.5 of the row 344..349, before the
  Ingeri bastion's face, nose north. Keep that bay and the lane to it free. See cars.md, "The second secret car".

## Built by the place constitution (24 Dec 2026)
- See `.claude/rules/place-constitution.md`, "Vabaduse väljak as the example". Every texture here is a file in public/tex/vabaduse; after changing a
  painter (`*Canvas` in vabaduse.js, vabaduse-park.js) run `python3 scripts/places/bake-tex.py`. The build stages are generators: put a `yield`
  between the parts of a new long stage. The car park takes its textures from `v.parkTex`.

## Edges of the terrace, stairs, well and court (25 Dec 2026)
- The court under the column had no north wall (it was taken for the stairs' side, a metre off): `WEDGE`, the sliver between, lies at the stairs' level (`ownY`), the wall stands.
- The square's cover lays the 1 m cells an edge runs through in quarters (`rimCell`, `rimKind`, `rimY`): whole cells spiked down over the edge or were left out, the sea beside the walls.
  A raised rim over the map's paving gets a stone edge. The court's floor asks `trenchY`, not `ownY` (a corner on the outline fell to 0).
- `BASTION`'s low piece runs on to the high wall (145.2,350.5). places.py: longest step 13 ms. Frame at 230,340: tier 0 452 -> 454 calls, +0.6 % triangles; tier 4 505 -> 506, +0.5 %.
