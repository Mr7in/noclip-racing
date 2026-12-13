---
paths:
  - "src/stuntpark.js"
  - "src/stuntpark-data.json"
  - "scripts/stuntpark/**"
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
