---
paths:
  - "src/stuntpark.js"
  - "src/stuntpark-data.json"
  - "scripts/stuntpark/**"
  - "src/quarry-works.js"
  - "src/quarry-works-data.json"
  - "scripts/models/build-quarry.mjs"
---

# Harku stuntpark

## Harku stuntpark (9 Dec 2026)
- Martin: the Harku limestone quarry (Harku tee, west of Tallinn) as a freestyle stunt park, the focus on jumps and drifting. Scope in
  the project doc `claude/harku-stuntpark-skoop.md`: freestyle session + every jump its own record, real relief + earth ramps, 8-10 jumps
  incl. one mega jump, tape and a flagged gate on Harku tee, paddock, things to jump over, banked turns. No gymkhana there for now.
- The play area (scripts/area.json) was widened at the quarry: its west part and Harku tee beside it lay outside the border.
- The game's own ground already follows the quarry within about 0.5 m of the 1 m lidar (floor 17..20 m, rim 30..33 m; the faces are
  src/walls.js walls), so the park lays no new ground. `python3 scripts/stuntpark/plan.py <dtm folder> [check.png]` (sheets 63831,
  63833 of `dem_1m_geotiff`, downloaded when missing) writes src/stuntpark-data.json: the floor polygon from the lidar (< 22.5 m, the
  biggest piece), the jumps, rollers, berms, the way in, pillars, containers, the paddock as a raceway site and the map's way ids on the
  floor (dropped: `DROP_WAYS`). It prints the floor's spread under each jump; `bad` must be 0. Positions are E / N there, read off the lidar.
- src/stuntpark.js: everything is earth heaped on the floor. world.ground = max( ground, the highest thing there ); a line thing (kick,
  table, gap, roll, the ramp) has an axis ( u along from the toe, v to the left ) and a plane fitted to the ground under it at build time
  (`fit`); earth banks at 45 deg beside the lane. Kicker: y = H ( u / L )^p with p from the lip angle; gaps: the kicker, a gap, a landing
  with a 42 deg face, a deck and slopes; berms: a polyline, y = H ( v / w )^2 rising to `side`. The ramp down from the rim keeps the
  rim's height until the rim ends, then goes evenly down (fill only: it never cuts). Also hooked: surface (7, hard gravel, on the floor,
  the way in and every thing), plane (the wheels take their points against the ramps, not on a lip or crest), airUp (over a landing the
  car is eased parallel to it), closest / raycast (containers, the bus, wrecks, pillars, the gate's towers: one BVH).
- The floor is drawn as gravel: roads.js calls `world.patchClass( key, arr, e0, n0 )` on every chunk's class map, and `world.wantsClass`
  gives a chunk without a class map one (all lawn first); 250 m squares the map has no street chunk for at all get theirs in `fillClass`.
- The paddock (tents with the WRC cars, transporters, Harku / Estonian / team flags, boards, tyres, tape along the jump lines and the way
  in) is `raceway.plan( 'harku', DATA.site )`. raceway.js flags: code 'H' = Harku's flag.
- Modes: the floor is drift zone 'harku' (poi.js, `stunt: true`, `pad: 14`: the freestyle session starts only when the car stops in its
  pillar in front of the paddock, not anywhere on the floor; startDrift puts the car there exactly). In the zone a combo lives on through
  the air and every landed jump adds points to it ( 300 x airtime + 15 x metres + 60 x height ) x the multiplier with the tag HÜPE, or
  starts one (a drift right after the landing keeps it going); a crash loses it. The session's results and board are the drift ones
  (`zone.dz.harku`).
- Every jump's record: the take-off point (last ground contact) on a kicker's last 7 m (`kickerAt`) names the jump; the distance is from
  the lip along its axis (`distance`, 10 cm). Store `hp1`, boards `jump.harku.<id>` (worker SCORE_BOARDS 1..400 m), Sõida > Hüpped has the
  park and a row per jump (the go button puts the car 70 m before the toe), the HUD shows the live distance and the jump's record.
- Measured headless (rally car, keys flat out): k2 at 95 km/h 27.2 m, 1.15 s; the mega jump at 134 km/h 107 m, 3.4 s, 17.6 m over its lip,
  landed. The park is about 80 000 triangles in 31 meshes, shown within 2.3 km, built from 1.5 km.
- Second pass (9 Dec 2026, evening; Martin: jumps go 100 m and more, so no landing ramps; more jumps, also off the quarry's own heaps;
  the tape ran over Harku tee and the gate stood askew; a jump over the house). 13 jumps, every one onto the open floor with a long
  clear runout (plan.py checks it: `bad` must be 0): kickers 1.2..8 m (`what` + `ob`: containers, the bus, wrecks, the mega jump's
  container wall, set `ob` m past the lip), `maja` over the house on the floor (lip 22 m before it, ~110 km/h clears the roof), and
  `mound` jumps: a run-in up a heap (`ul` = toe to lip; stuntpark.js `moundProfile`: the heap filled to at most `g`, only climbing,
  crests rounded to 130 m, a lip of H over the crest). The mega jump's run-in is a drop-in off the big heap (`runin`, a Path no
  steeper than 22 %, never climbing, crests rounded): from a standing start 101 m. The way in (`path`: a polyline off Harku tee at a
  right angle, its height the ground's upper envelope no steeper than 11 %) and the gate across it (`gd`) are parallel to the road;
  nothing stands on the road. Distance lines run to 40..160 m by the jump's size, skipped over heaps, under the house and on other
  jumps. Measured (rally, keys flat out): maja 90 m, mega 101.7 m, m2 95.8 m.
- Test drive headless: put the car on a jump's run-up with `stuntpark.runUp( f, back )` and
  `game.goTo( x, z, yaw, true )`, hold KeyW, read `game.jump`, `game.hpBest`).

## Third pass: ground, gaps, the vigursõit, tape and tyres (14 Dec 2026)
- Martin, after a player's feedback: the floor was one flat colour, you could not see where a heap is; more jumps, short and long
  gaps, landings further out because cars arrive fast across the big floor; no jump that climbs a heap to a flat deck and a kicker
  at its end (the heap jumps m1..m4 were exactly that: `moundProfile` filled the heap to a plateau); a kicker built as one hill of
  earth is fine. A gymkhana in the same area over the same jumps; tape along the quarry's edges; tyres to mark elements and courses.
- **Ground**: plan.py writes `public/stuntpark-ground.bin` (zlib, 1 m cells over the floor's box, `DATA.gc` = x, z of the north-west
  corner, w, h; 255 off the floor) from the lidar: gravel 5 on the flat, bare earth 10 on slopes and heaps, scrub 11 / meadow 1 on
  heap tops and along the faces, wide patches of packed dark gravel 13 and light limestone dust 14 (two new ground classes in
  world.js `groundColour`, grip as gravel in `CLASS_GRIP`; class 4 sand was too yellow). stuntpark.js `loadGround` fetches it when
  the park is built (DecompressionStream 'deflate') and redraws the class maps already loaded (`patchOwn`, tex.needsUpdate); before
  that the floor is plain gravel. Not in the JS bundle on purpose (57 kB).
- **Jumps** (14): m1..m4 removed. Gaps v1 Lühike vahe (gap 22 m), v2 Keskmine vahe (30), v3 Pikk vahe (44, one container in the gap,
  `what: 'box1'`): kicker at 14..18 deg, a landing 0.4 m higher than the lip with a short deck and a 10 deg slope down. Measured
  headless (rally car, flat out): a car flies about 25 % further than v^2 sin 2th / g and reaches the toe at 90..125 km/h from
  40..110 m of floor; v1 at 95 km/h 43 m, v2 at 100..111 km/h 49..54 m, v3 at 100..115 km/h 46..73 m, all landed. A car that
  overshoots lands on the floor: low lip angles keep it low enough. The search for free lanes was a one-off script (every floor
  point and heading, the approach and runout clear of other jumps' lanes, pillars, the bay, the house). plan.py's checks know gaps
  and tables now (`endU`: the runout starts after the landing).
- **Headless jump test gotchas**: hold the throttle in the air (without it the nose drops and the landing counts as a crash: the
  game's own air control), decay `vehicle.impact` every step as main.js does (`*= exp(-6 dt)`), else one hard hit marks every later
  jump lost, and do not start a run-up past the floor's edge (a start 100+ m back can be on the rim: the car falls into the quarry).
- **Vigursõit "Karjääri vigursõit"** (`vigur-harku`, gym, 782 m) in the south bay: plan.py `course` (control points, start, slalom
  tyre posts, the pillar, painted words), stuntpark.js `coursePath` / `stuntTracks` (main.js pushes it with the airport's and the
  harbour's) and `buildCourse` (src/vigur.js: chevrons, words SLAALOM / LAUD / 360° / KALDKURV / LAINED / HÜPE, the pillar, the stop
  box). Order: slalom east round four tyre stacks, right turn, south over the table t1 (Laud, 1.4 m, 12 deg), a full circle round
  the pillar, the banked U-turn b1, north over the rollers r1, left, west over the small kicker k0 (Rajakikker, 0.8 m), U-turn back.
  t1 and k0 are park jumps with records but no distance lines (`nl`: they crossed the course). The pillar is solid through a
  `world.treesNear` hook. The bot (scripts/bot circuits.js filtered to this id, nearest-point search only 6 points ahead or it cuts
  the circle and misses gate 8): every gate, stops in the box, 62 s.
- **Tape** along the floor's edge: 5 m in from the faces, a post every 7 m, broken at the way in, beside jumps and berms, over heaps
  (`site.tape`, about 380 posts). **Tyres**: raceway sites take `marks` = single stacks [ x, z, colour 0..3 ] (raceway.js: black,
  white, black, red); they fly like every tyre stack. A white stack each side of every toe, a red one beside every lip, the slalom
  posts and the inside of the course's turns.

## The working quarry: machines, the crushing plant, stockpiles, site cabins (23 Dec 2026)
- Martin: "too much empty ground in the quarry, bring life into it: quarry machines and mining equipment from Sketchfab, little
  mining houses; could we get a machine to move?" Project doc `claude/harku-karjaari-tehnika.md`.
- **A layer of its own, tier 3 (Kõrge) and up** (src/quarry-works.js `MIN_TIER`): the map's detail was frozen (map constitution, the
  floor was `ok: false` that day), and new detail may come only as a layer tiers 0 and 2 do not load. Below tier 3 nothing is
  fetched, drawn or hooked: no piles, no solids. So the floor differs by tier there; nothing of it is in a jump's lane.
- **Where**: scripts/stuntpark/works.py -> src/quarry-works-data.json. Positions are picked by hand on the park's ground raster in
  the three parts of the floor no jump uses; the script only checks (on the floor, 4 m from its edge, out of every jump's lane 120 m
  before the toe to 175 m past the lip, 12 m from the course, pillars, containers and the way in, 25 m from the paddock and the
  stands) and fails with `bad` over 0. Run it again after plan.py moves a jump.
  North-west bay: a dig at the north face (excavator, rock pile behind it, a dumper in front), the crushing plant (feed pile, the
  wheel loader's Y, a tracked jaw crusher, two stacking conveyors onto two stockpiles), the site cabins north of the way in (an
  office two cabins high with its stair, two more cabins, a toilet, the diesel tank, a parked dumper and loader). Middle, north
  side: a second dig, two stockpiles. North-east: a stockpile, a loader, a dumper, a cabin. Stacks of cut limestone blocks.
  All of it is a plausible working quarry (L1, a guess), not Harku's real plant.
- **Models**: `node scripts/models/build-quarry.mjs` -> public/models/quarry.glb (245 kB). Five Sketchfab models, all CC BY
  (CREDITS.md), fetched with the Sketchfab MCP to Martin's Downloads\karjaar: tori1243's excavator (11 000 triangles), yusufes'
  JCB 435B loader (9 000), drcrazzie's Komatsu HD465 (7 400), RobbyHollister's "Bulldozer" (it is a wheel loader, 6 200),
  dumokanart's conveyor kit (the assembled one without legs, 3 400). As the ships: colours in the vertices, flat-shaded.
  A moving model keeps the file's node tree with one mesh on every node that moves, and the author's clip (rotations only) under
  the machine's name; the JCB's skin is cut into rigid parts, one a bone. Check sheet: `npx vite --port 5199`,
  `python3 scripts/models/quarry-check.py out_ '[{"only":"loader","dist":15,"t":2.4}]'`.
  Gotchas: colours rounded in even linear steps turned dark tyres and tracks maroon and green (rounded on a square-root scale
  now); `simplifySloppy` wants a target divisible by 3; the file's positions are quantised under each node's own matrix, so a
  node goes into the scene whole, never its bare geometry. Not used: "Stone Crusher AO" (a medieval wooden one), the Portacabin
  (648 nodes for a box): the crusher, cabins, toilet, tank and blocks are built in code.
- **What moves** (only within 420 m of the place): the excavators loop their clip (swing 180 degrees, dig behind, swing back
  over the dumper; the clip's drive forward is dropped); the wheel loader drives a Y (two quadratic curves from the turning
  point: to the feed pile, to the crusher's hopper; `STEPS` seconds a step), the game turns its tyres by the metres driven and
  bends its joint by the turn, the clip is scrubbed by hand (0..0.9 s scoop, to 2.2 s arms up, 4.8..5.6 s tip, to 6.65 s down);
  stones ride the belts and fall on the piles (one instanced mesh).
- **Physics**: piles are ground (ground / surface 7 / plane hooks; a cone at 31 degrees with a rounded top: a car drives up and
  over). Cabins, the crusher, standing machines, the tank and blocks are boxes in one BVH (closest / raycast). The loader is a
  box that moves with it, answered in the closest hook (a point inside goes out through the nearest side). Conveyors and the
  excavator's arm are not solid.
- Machines are models within 520 m of their place, plain yellow boxes beyond. Cost measured headless on tier 4 with the car
  50 m south of the plant: 140 -> 148 draw calls, 311 000 -> 362 000 triangles.
- Not done: sounds (engines, the crusher, a reversing beeper), dust, tracks that turn, a dumper that drives, the kit's own
  conveyor legs. Not checked: a real GPU, Martin's own drive, a hit on the moving loader at speed.
