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
- **Kristiine vigursõit** (`vigur-kristiine`, kristiine-course.js, 429 m, 13 gates, `open`): all on one level (18.66), so
  buildVigur's yAt is one number. From the ramp's mouth south down the west lane, east past the atrium, a full circle round a
  post, north up the east lane, a three-cone slalom west across the plaza, a turn back round a post, east, over the bridge,
  a kicker on the old roof deck, a turn and a quarter round the last post, the stop box. Posts under the slab are 2.45 m.
  `deck: true` on the track: modes.js puts the car on the gate's own height at the start and on a reset (the terrain is 11 m
  below). The kicker counts only at the deck's level (class Kristiine's ground hook). The roof deck is not in the course:
  the same x, z on two levels cannot share buildVigur's paint.
- **Checks**: `node scripts/kristiine/course-check.mjs` (npm test: the line on the floor and deck, clear of columns, atrium
  and the roof ramp, posts and cones at their distances, gates); `node scripts/malls/drive-check.mjs` builds the real meshes
  with kristiineExtras and walks street -> ramp -> `park.way` -> roof ramp -> roof without touching a wall. In the page
  (headless Chrome): the ground from the Tulika junction up the ramp to the floor, worst step 0.06 m (was a 1 m hump and
  pit); an autopilot through all 13 gates into the stop box; pictures of every part.
- Not checked: a drive by hand, a real GPU, a phone. The course is short next to the bus depot's 1.19 km.
