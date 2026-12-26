---
paths:
  - "src/kristiine.js"
  - "src/kristiine-course.js"
  - "src/kristiine-data.json"
  - "scripts/kristiine/**"
---

# Kristiine keskus: the car park and Kristiine vigursõit

## A model of its own (22 Dec 2026)
- Martin: the drive onto the ramp had a hole; up the ramp the car park lay diagonally to the centre and the streets ("they are
  square to each other"); build the roof car park and the two parking levels out, a gymkhana on the second-floor car park, the
  right ways into the centre and into Coop; "Kristiine could be built as a separate model, properly".
- **What was wrong.** (1) The hole: the map's service way to the ramp (way 755) climbed to 8.55 m over its 20 m and fell back
  to the ramp's own 7.6 m, a hump with a pit behind it. The 1 m lidar has the yard flat (7.1..7.4). Fixed in
  src/way-levels.json (a hand row in scripts/levels/way-levels.py `FIX`), not here. (2) The diagonal: malls.js tiled one bay
  texture and its column grid along the map's x / z over the covered floor; the house stands at -22.4 degrees.
- **Data**: `python3 scripts/kristiine/build.py` -> src/kristiine-data.json, one site of malls.js (it takes the place of the
  `kristiine` site of malls-data.json, like the airport's deck is pushed in). Everything of the car park is laid out in the
  building's frame: u along its long walls (east-south-east), v across; `uv()` / kristiine-course.js `f()`. The old house's
  terraces are the lidar's of 5 Dec (scripts/kristiine/masses.json, a frozen copy) less the car park's clean polygons.
- **Measured** (10 cm photo of April 2023, sheets 587540 / 587541, `scripts/paint/fetch-ortho.sh <dir> 540 6587 542 6588`; 1 m
  lidar `ndsm_abs_1m_geotiff` of the same sheets): the old house's roof deck in the north-east (18.6 m, `ne`), the 2010 wing's
  covered parking floor (18.6) under its roof deck (21.8, block `wing` with `cover`); its west wall is square to the ramp, 7
  degrees off the rest. The ramp from Tulika arrives on the covered floor at the wing's north-west corner (18.0..18.4 under the
  deck's edge), not on the roof. A bridge 5.5 m wide joins the covered floor and the old roof deck (part of `ne`'s polygon).
  The roof ramp runs along the east edge: 21.8 at v 759 down to 18.6 at v 786.5 (kind `inner`). Roof houses, the glass roof
  over the atrium (`glass` block), the north house and the stair core by the old deck (`house` blocks).
- **Not measured** (no photo from inside; say so when asked): the rows, columns and doors of the covered floor. Rows follow
  the roof's own; no column stands in the line of a car coming in off the ramp. The doors (`park.doors`: KESKUS, COOP on the
  atrium's faces and the roof houses) are my placing.
- **malls.js, new for a site with `park`**: `kristiineExtras` (src/kristiine.js) is called from build(); a block with `rows`
  gets a plain floor (`ufloor`) and deck and no bay texture or column grid; `glass` clads a block in the curtain wall; a
  covered floor against a taller neighbour gets a wall from floor to slab (`blocked`: it was open into the neighbour's hollow
  inside); a covered floor is open only towards a neighbour that is a deck. A polygon edge is judged by its middle: give an
  edge a vertex where its neighbour changes (the wing's north edge at u -1195).
- **kristiine.js `kristiineExtras`**: bay lines as quads (`park.rows`: surface, u0, u1, back line v, 1 / 2 / 3 = towards -v /
  +v / both), columns and lamp strips of the covered floor, the atrium's glass walls down on the floor, the roof ramp's
  parapet on the roof and walls under it on the floor (a car fitted under its high half), doors (glass bay, canopy, a board:
  `malls.board()` faces ( -dir z, dir x )), the P over the ramp's mouth.
- **Kristiine vigursõit**: the first layout (one level, 429 m, board `vigur-kristiine`) is gone, see the second layout below.
- **Checks**: `node scripts/kristiine/course-check.mjs` (npm test: the line on the floor and deck, clear of columns, atrium
  and the roof ramp, posts and cones at their distances, gates); `node scripts/malls/drive-check.mjs` builds the real meshes
  with kristiineExtras and walks street -> ramp -> `park.way` -> roof ramp -> roof without touching a wall. In the page
  (headless Chrome): the ground from the Tulika junction up the ramp to the floor, worst step 0.06 m (was a 1 m hump and
  pit); an autopilot through all 13 gates into the stop box; pictures of every part.
- Not checked: a drive by hand, a real GPU, a phone. The course is short next to the bus depot's 1.19 km.

## The facades after photos (22 Dec 2026, evening)
- Martin: "build the whole Kristiine model out ... the newest facade ... the shop signs as they are now ... it must look the way the
  real one looks". Data in scripts/kristiine/facade.py (photo sources in its head), drawn by src/mall-kit.js, law: mall-law.md.
- Known by: Endla's dark box with KRISTIINE, seven food names and the gold folded canopy; fins on both sides of it and round
  the east corner; the car park side's 3 x 8 boards over Lido's band; the south front's two curved red screens, white tower ring
  and pink screen.
- build.py `FRONT`: three clean blocks (`mat: 'dark'`) for v < 605.4 in place of the lidar's jagged front. The atrium moved 5 m east.
- **Not seen / estimated**: MyFitness and the windows of the north-east side, the look and place of Coop's board (it became Coop in
  October 2026; Prisma's place is reused), the west side by Tulika, the doors on the parking levels, the order of some
  boards. No board for SEB, iDeal and Chopsticks: not in the centre's list on 22 Dec 2026.
- **The sun of devices without shadows** was found here: placeSun() runs only with shadows on, so on light graphics the
  light stood at its default ( 0, 1, 0 ), straight overhead, and no wall in the city was sunlit. main.js now sets the direction at the start.
- **Paid for inside the house** (the freeze of map-constitution.md came the same evening; the first version cost +4 calls, +5 400
  triangles): build.py joins roofs within 0.42 m and straightens the terraces to 0.8 m (502 corners -> 347), `B.finish` folds the
  one-colour parts into the facade's meshes, no copings on plain roofs, no ends on columns and fins. Gate against main at
  Kristiine: t0 calls 345 -> 337, t4 470 -> 464, triangles level (509 280 -> 509 208; 2 321 628 -> 2 321 474).
- Checked: npm test, drive-check, autopilot through all 12 gates (0 stuck, 0 cones), pictures of twelve views. The gate's
  `kesklinn t0` reads 227 or 246 calls on one and the same build (how long the place loaded): repeat it before believing an OVER there.
  Not checked: a real GPU, a phone.

## Kristiine vigursõit, second layout: top floor, one floor down, over the bridge (22 Dec 2026, late)
- Martin: "it has to be made simpler: start on the highest floor, go on one floor down, finish over the bridge on the terrace"; asked, he said
  the trouble was "I cannot tell where to drive", the terrace is the old house's roof deck, down by the ramp, keep the slalom and one circle.
- **One thing to do on each level**: roof (21.85) three slalom cones; down the roof ramp; covered floor (18.66) one circle and a half round one
  post, north up the east lane; the bridge; the old deck has only the stop box. 284 m, 11 gates, board `vigur-kristiine2`. No jump, no U-turn.
- **A line on two levels**: every point of `coursePath()` is [ x, z, y ]; `surf( x, z, ref )` is the surface nearest to `ref` (between the
  ramp's ends the ramp). vigur.js passes a point's / label's / stop box's / pillar's height as the third argument of `yAt`; other courses give
  none. `every: 2`: a chevron each 6 m instead of 9.
- **A fault found**: gate arches are 6 m high, the slab is 2.7 m over the floor: from below no beam was seen and from the roof the arches stood
  up through it. A track may now give `ghs`, a height per gate (modes.js `g.h`): 2.5 m under the slab, 3.6 m on the ramp.
- `must` gates have `after`: the circle passes its south side twice, the second pass counts, so the whole circle has to be driven.
- The start stands 14.5 m in from the west edge or further (spawn + 7.5 m of camera): nearer, Coop's board on the edge hid the car.
- Checks: course-check.mjs (levels in the order roof, ramp, floor, deck), drive-check.mjs walks the run against the real walls, and
  `python3 scripts/kristiine/drive.py [cars]` drives it with the game's physics (`--shots`: pictures at each gate). Rally, F1, M5, Golf at
  up to 50 km/h: all gates, no cone, about 31 s. The 'Cuda spun out of the circle at that pace and made it when driven gently; the Sierra
  touched one cone. Gate counts at Kristiine against main: calls 348 = 348 (t0), 423 -> 422 (t4).
- vite with `watch: null` keeps serving the modules it read first: restart it after an edit, or the check drives the old course.
- Not checked: a drive by hand, a real GPU, a phone.

## The ramp from Tulika: gaps, edges that threw the car, the real parapets (26 Dec 2026)
- Martin: "the ramp is completely broken: the edges throw the car on its side, no barrier in front on the way up, on the way down there are gaps and the car falls through".
  Reproduced first: `python3 scripts/kristiine/ramp-drive.py golf4` (the game's physics along both edges, up and down): 36 faults of 46 runs, up to 157 degrees. Now 0, at most 15.
- **The gaps** (86 places by an open-edge scan, 0 now; the scan is in drive-check.mjs): (1) the last sloped point stood 1.8 m short of the west wall and buildRamp takes a level piece whose
  middle is inside the house for the floor: no deck, no parapet there (`ramp_line` in build.py puts a point just inside the wall); (2) the deck's own parapet left 0.6 m free on either
  side of a ramp (`own` ramps: 0.02); (3) the old deck's south edge ran 44 m in one piece, its middle at the north house: no parapet on the 17 m to the bridge (vertex at u -1195).
- **What threw the car**: world.groundNormal asks the ground 1 m to each side of a wheel. Past a parapet that is metres lower, so the pad under the wheel stood on end. A drop on one side
  only is no slope now. This was the open point of viaducts.md ("a car that scrapes along a railing hops"): Haabersti's edge drives 4 -> 1 flights. Also `Ramp.rim` / `Flat.near` in malls.js:
  a wheel past the edge stays at the ramp's level (as deckRim does on bridges), and the roof ramp's opening is as wide for the wheels as it is drawn.
- **After the 10 cm photo (April 2023) and OSM**: white parapets from the real foot (they stood 4.65 m out into the yard), a dark portal with a red and white height bar, eleven fins on white masts
  on the car park side, a white centre line. The lift gate (OSM node, open 07:40..23:00) lay across the lane: its arm stands up now (`lgate` fifth number 2 in streetkit.json, `HAND` in build-furniture.py).
- Estimated: the portal's height, the fins' height (off their shadows). No photo from the ground was found. Fewer triangles than before at all six views (the ramp's straight pieces are joined).
- Not checked: a drive by hand, a real GPU, a phone.
