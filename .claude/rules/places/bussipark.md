---
paths:
  - "src/bussipark.js"
  - "src/bussipark-course.js"
  - "src/bussipark-data.json"
  - "scripts/bussipark/**"
  - "scripts/models/build-bus.mjs"
---

# TLT bus depot, Kadaka tee 62a

## The depot and Bussipargi vigursõit (18 Dec 2026)
- Martin: build out TLT's bus depot (Kadaka tee / Ehitajate tee): canopies, buses and car parking as on the map, one long
  gymkhana over the whole yard with parked TLT buses as obstacles (jump over them, donut round them) and a building to drive
  through. His picks: the MAN Lion's City model, the drive-through building is the wash (pesula), jumps over one bus, over three
  side by side and one big final jump, ramps in the depot's own style (trailers), not the usual kickers. Scope: project doc
  `claude/bussipargi-vigursoit-skoop.md`.
- **Data**: `bash scripts/paint/fetch-ortho.sh <dir> 537 6585 538 6587` (sheets 585537, 586537, April 2023), then
  `python3 scripts/bussipark/trace.py <dir> [check.jpg]` -> src/bussipark-data.json: `canopies` (the seven green roofs, by
  colour: centre, unit axis, length, width 9.4 m) and `buses` ([ x, z, heading ]). The automatic search for white bus roofs found
  a quarter of them (most are articulated: two white halves round a grey bellows), so every bus is a mark by eye (`HAND`,
  pixels of a 0.29 m picture) fitted to the photo within 4 m and 8 degrees; a bus is slid along itself until it is clear of a
  canopy's middle row of posts. The real buses are mostly 18 m, the game has one 12 m model: a 12 m bus stands where each stood.
- **The bus**: `node scripts/models/build-bus.mjs` (raw/tr-man-lions-city.glb: karpworkz' "MAN Lion's City 12G", CC BY, credit
  "Made By KarpWorkz", Martin's Downloads\tallinn-racing-cars\man-lions-city.glb) -> public/models/bus_tlt.glb, 68 kB, two
  meshes with the colours in the vertices: `hi` (the model without its inside, 12 000 triangles: the real simplifier with
  locked borders, vertices split by colour so the livery's edges stay) and `lo` (a drawn box, 800 triangles). The file is a
  quarter of real size with stray badge layers far above and below it (`BOX`). TLT's livery (white, turquoise lower panels with
  slanted ends, turquoise dashes along the roof's edge; ERR's photo of the 2020 gas buses) is painted by position on the body
  materials, cut to 20 cm triangles first. bussipark.js draws both instanced: the six nearest within 60 m as `hi` (`lod`).
- **What the game had there** differs from the photo at the edges: plan against the game, not the photo. A 2 m raster of
  world.closest / treesNear / surface over the yard (headless page) showed: the lane between the hall's south-east wall and the
  long building is closed by a link between them; the fence stands 9 m off the canopies' south ends; the hall is about 3 m
  bigger than on the photo. scripts/bussipark/course-check.mjs dumps the lap, the course's buses and ramps for such a drawing.
- **The wash hall**: the map had one block with a blurred roof photo. `CUTS` takes it away whole as two convex prisms and
  `dropPassage` drops the map's own two passage boxes through it (OSM maps a covered lane through the hall and one through its
  wing); with those boxes left, or with the cut given as boxes, world.js closes each cut with a ceiling and side walls, which
  stood in the new hall as two long slabs. `buildWash`: walls with two doors at each end (lanes at 5.5 and 14.5 m from the
  railway wall, 8 m wide), a partition to the workshop, the low wing, gantries, brush rolls, the dark aprons with white lines.
  Which building is the wash is read off the photo (fresh asphalt aprons with two lanes at both ends) and TLT's own page
  (a public vehicle wash at Kadaka tee 62a); nobody confirmed it on site.
- **The course** (bussipark-course.js, no three.js in it; 1.29 km, id `vigur-bussipark`, gw 9): from the stop box beside the
  hall east along it, a slalom down the south-east aisle, back west along the fence, north up the aisle between the first two
  canopies over three buses, a turn and a third round a bus in the plaza, through the wash (the yard-side lane), two slalom
  cones on its far apron (they take the speed off), over one bus north of the gate house, an eight round two buses, south
  beside the hall over four buses into the stop box. Frames: `f( a, b )` along / across the canopies, `w( a, c )` in the hall.
  The photo's buses within 6 m of the line (tested along their length) are left out (`keepBus`).
- **Ramps**: vigur.js kickers with `own: true` (buildVigur then draws nothing for them) and `arch: false`; bussipark.js draws
  each as a tipped trailer on the kicker's own curve. Lips 3.3 / 2.9 / 3.3 m, 20 / 18 / 22 m long. world.ground adds `kickAt`.
- Also hooked: world.closest (buses, canopy posts and roofs, the hall's walls: bounds trees), treesNear (cones).
  roads.parked.keepOut (new, parked.js): no parked car of the map within 8.5 m of the line or 8 m of a bus.
- Measured in the page (rally car, physics stepped by hand at 120 Hz from a standstill 30..40 m before each ramp): 65..77 km/h
  at the lip, 30..39 m flown, the car's middle 0.5..1.0 m over the bus roofs (before the lips went up 0.3 m), no hard landing.
  A scripted drive (pure pursuit along the line, 60 Hz) passed all 39 gates and stopped in the box: 113 s with 6 cones.
- Not checked: a drive by hand, slow cars over the buses (under about 55 km/h at the lip the car meets the last bus), a real
  GPU, a phone. The lane beside the fence (9 m) is the tightest place.

## The course, second layout: a run, not a loop (18 Dec 2026, late)
Martin drove the first layout: "the course is very good otherwise", four things wrong. What changed and the rules out of it:
- **Start and finish are different places.** The first layout was a loop, so the start ran through the finish's stop box
  ("very confusing"). A track may now say `open: true` (bussiparkTracks): the run starts 14 m before gate 0 as ever, the
  finish line and its stop box are the LAST gate (modes.js `circuit`, `F`), the intro map marks START and FINIŠ apart and
  does not close the line, vigur.js `buildVigur` takes `open` so the chevrons do not wrap. `coursePath()` is an open line
  and nothing in bussipark.js may index it modulo n. Start: the lane south of the hall, driven east. Finish: beside the
  hall's north-west wall after the last jump, driven south. The other courses are loops still.
- **More buses behind every ramp**: five (was three), three (was one), six (was four); `over( k, n )` lays them from 4.3 m
  past the lip, 3.15 m apart. The ramps kept their first size on purpose (20 m / 3.3, 18 m / 2.9, 22 m / 3.3): raising
  them for the longer rows made the jumps as easy as before. Scripted rally car: 69, 65 and 80 km/h at the lips, landing
  36, 31 and 45 m past them; the rows end 18, 12 and 21 m past them.
- **No figure eight** ("a cool idea, but confusing seen from the ground"): one bus by the gate, a turn and a half round it,
  the word SÕÕRIK. A figure only reads from the ground when it is one circle round one thing.
- **Gates on straights only, fewer bends.** Gates were every 36 m wherever that fell, so some stood in corners and inside
  circles. Now: a gate where the line turns under 0.06 rad over 18 m, about every 42 m, none from a ramp's foot to 45 m past
  its lip, one at each ramp's foot, one on the far side of each circle (`must`), the slalom's four. 24 gates, 1.19 km.
  The two slalom cones in the wash's exit and the wiggle past the gate house are gone: the hall is driven straight.
- New board `vigur-bussipark2` (the course changed); the first evening's times stay under `vigur-bussipark`, unlisted.
