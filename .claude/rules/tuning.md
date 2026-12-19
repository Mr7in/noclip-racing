---
paths:
  - "src/wheels.js"
  - "src/wheels-data.json"
  - "src/tuning.js"
  - "scripts/models/build-wheels.mjs"
  - "scripts/models/wheel-inspect.mjs"
  - "scripts/icons/wheels.html"
  - "scripts/icons/wheels.py"
  - "public/models/wheels.glb"
  - "public/wheels.webp"
---

# Tuning: wheels, stance, parts (from 19 Dec 2026)

Scope and Martin's decisions: project doc `claude/tuuning-skoop.md`. Read it before any stage.

## Stage 1: the wheel shop and stance in the garage (19 Dec 2026)
- Martin, 19 Dec 2026: customization for the cars, cosmetics first (wheels and tyres, spoilers, stance), later engine parts;
  tied to progression (XP levels, part crates in town, a circuit's record, workshop tasks, Live city events); a part opens once
  for the account and fits every car; every car may be tuned, the fixed-livery ones too (the F1 car's open wheels are left out);
  both in the menu garage and, later, at real car repair workshops on the map (about 20, spread evenly over town, a door the car
  drives in through, GTA style). A tuning pack for 0.99 € will open the cosmetics only, never engine parts. Engine parts count on
  the leaderboards, all of them together at most 15 % (power, weight, brakes, tyres summed; about 4..6 % of a lap).
- **Sixteen wheels**, his list from his Sketchfab collection (heynic "Wheel Rim") with one swap: the "Yokohama Drifted Tire" is a
  tyre alone with the maker's name round it, so "Sideways D1" is gordeykomark's CR-KAI rim. All CC BY 4.0, credited in CREDITS.md.
  **Names are the game's own** (Apex SW8, Mesh RS ...; he approved the list): never the makers' names, and their marks are taken
  off the models (the rule of 7 Dec): logo pictures dropped for a flat colour (`tex.flat`), the tyre maker's lettering painted
  over from the rubber round it (`tex.ops`, `retouch`), the car maker's badge on Trail Six dropped and painted out.
- Raw files: Martin's Downloads\tallinn-racing-cars\wheel-*.glb (Sketchfab MCP, as the cars) -> scripts/models/raw/wheels/.
  `node build-wheels.mjs` in scripts/models writes out/wheels.glb (copy to public/models) and out/wheels-data.json (copy to
  src/wheels-data.json). `node wheel-inspect.mjs raw/wheels` lists what a raw file holds (parts, materials, sizes): a new wheel
  needs its `keep`, `axis` and usually a `tex` entry. Then look: `npx vite --port 5199`,
  `python3 scripts/icons/wheels.py sheet out.jpg [id ...]` (three views each, OPT='{"rim":13214011}' paints the rims) and
  `python3 scripts/icons/wheels.py tiles` (public/wheels.webp, the garage tiles: one strip in wheels-data.json's order, so
  **render it again whenever a wheel is added or the order changes**).
- The file: one node `w_<id>` per wheel, the axle along X, the face to +X, centred on the barrel (not on a knock-off spinner).
  A rim has radius 1 at its lip; a `whole` wheel (rim and tyre one picture, or the tyre is the point: Deep Dish 13, Pony 64, Oval
  Aero, Ice Stud) has radius 1 at the tread. One mesh per material (`join`), at most 11 000 triangles, 512 px webp: 1.97 MB,
  fetched the first time a tuned wheel is wanted (`wheelPack`). Keep it under 2 MiB.
- src/wheels.js `tunedWheel( id, { R, W, size, width, side, front, mats } )`: a rim is scaled to `RIM_SIZE[ size ]` of the car's
  own tyre radius and gets a tyre made here (lathe: square shoulders, three grooves; cached per size), a brake disc that turns
  and a red caliper that does not; a whole wheel is only scaled (its own width, held within 80..125 % of the car's tyre). The
  right-hand side is the left one turned half round. Rim materials are double-sided (a barrel is seen from inside through the
  spokes). `paint` in the data: the materials the garage's rim colour paints (none on the one-picture wheels).
- car.js `car.setWheels( id, [ size, width, track, camber ] )`: hides the car's own wheel meshes (`wheels[ i ].own`), hangs the
  tuned ones on the same spin / pivot groups, copies the reflection and shadow flags off the wheel they replace. Track
  (`OFFSETS`, up to +36 mm a side) and camber (`CAMBERS`, up to about 6 deg) move the pivot and work on the car's own wheels too;
  camber is also kept in `pivot.userData.cam` because bodymotion.js sets the pivots' rotation every frame while driving.
  Physics does not change: the tyre's radius and the contact are the car's own. `carTunable( id )`: false for `open` cars.
- main.js: `S.wheels` / `S.stance` per car in the store, and with the account on every device (src/cloudsave.js, the same day). `fitWheels( c )` when a car is
  built; a change in the garage shows on the turntable car at once and marks the street car stale (built again on the way
  out, so dirt and the shadow shape take the new wheels). The Veljed page: tiles (#gwh, `.wcard`), rim colour, then
  Velje suurus / Rehvi laius (tuned rims only), Rööbe, Kalle. A locked wheel can be looked at on the car (`gwPeek`), never
  saved. A fixed-livery car now has the Veljed page (its paint page stays hidden); `notune` hides it for the F1 car.
- src/tuning.js `WHEEL_UNLOCKS`: six wheels on XP levels 2, 7, 13, 22, 33, 41; four in crates, three for circuits, two from
  workshops, one from the Live city. **Only the XP ones can be won in stage 1**: the others show how they will be won and "comes
  with the next tuning update". Parts won later go into the store's `parts`. `?tuneall` opens every part to look at.
  A wheel that opens gets one line at the top (`checkUnlocks`, store `partsShown`).
- XP: `MAX_LEVEL` 50 (was 30) for the parts. The curve to 30 is unchanged and simply goes on (level 50 = 219 533 XP, about
  70 hours); four new titles at 35, 40, 45, 50 (Claude's wording, Martin has not seen them).
- Checked: every wheel on the check sheets; the real game headless (swiftshader): the Veljed page on the 22B and the Roadster,
  a locked wheel as a guest, stance at its ends, a drive off with tuned wheels and camber, phone width. `npm test` passes.
  Not checked: a real GPU and Martin's screen, a pad on the tiles, every one of the 30 cars with every wheel (arches differ:
  +36 mm track with the widest tyre may stand proud of narrow bodies), other players' wheels in the Live city (not sent yet).
- Still to do (later stages): spoilers (8), the tuning pack payment, part crates, circuit and workshop unlocks, the workshops on
  the map, engine parts, wheels of other players in the Live city, the career page's level road showing the parts.
