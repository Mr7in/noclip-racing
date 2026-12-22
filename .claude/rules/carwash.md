---
paths:
  - "src/wash.js"
  - "src/dirt.js"
  - "src/wash-data.json"
  - "scripts/wash/**"
  - "scripts/wash-test.mjs"
---

# Car washes and dirt

## Dirt on the car, car washes (18 Dec 2026)
Martin: "the car gets dirty as you drive and you go and wash it, much like the fuel tank; every car wash in town with its
real name; at a fuel station's wash you drive in and come out clean at the far end". A cosmetic mechanic: handling never
reads it. His picks: self-service = wash it yourself with the gun; about 70 km of asphalt to fully dirty; the look goes by
the surface; reward = collecting the washes and a clean-car XP boost. Scope and open ends: project doc `claude/autopesu-skoop.md`.

- **Dirt** (src/dirt.js): one level a car id (0..1) and a colour, store `dirt1` (browser only, like the tank). main.js adds
  the metres driven with `vehicle.wheels[ 2 ].surf` (world.surface): `DIRT_M` 83 000 m on asphalt (70 km at first, 25 km from 18 Dec; Martin, 20 Dec: "still too fast, half as fast", 50 km, hits halved too; 22 Dec: "still too fast, 40 % slower", hits x 0.6 too), `RATE` times faster on
  gravel 5, grass 6, sand / earth 8; races too, never in the air. `TONE` is what each surface leaves (grey film, pale gravel
  dust, brown mud, sand). A hit adds dirt at once (`bump`, table `HIT` by vehicle.hitKind, from main.js beside boonus.hit:
  a tree 2.4 %, wood (fences, benches) 1.8 %, a wall 1.5 %, posts, rails and parked cars 0.6 to 0.9 %, x 0.5..1.5 by the impact; Martin, 18 Dec:
  "through trees, fences and so on makes the car dirtier too"). At 85 % one pop-up; there is no gauge (the car is the gauge).
- **Look**: no textures. `attach( car )` (main.js makeCar) patches every opaque standard material of the driven car: the dirt
  sits low first, more on the tail and behind the wheels, value noise breaks it up, roughness up, clearcoat / metal / lamp
  glow down. Skipped: transparent materials, names with glass / light / lamp, and dark mirror-smooth ones (glazing painted
  solid). The frame comes from `uDirtInv * modelMatrix`, so wheels and moving parts need nothing of their own; `frame()` every
  frame. Only the driven car: the garage's car, parked cars and live players' cars are built without it.
- **The cabin is never dirty** (Martin, 20 Dec 2026: "only the outside gets dirty, the cabin always stays clean"). Names cannot
  tell cabin from body (the Volvo's black, the Supra's plastic are on both), so `attach()` measures the outer skin, glass
  included (`hullOf`, 10..60 ms a car, body frame: from the sides, above and behind, one 120 x 64 texture; mirrors and wings
  taken off again), and `dirtCabin()` in the shader leaves out what lies under it or is the skin seen from inside. From the
  driver's seat (`frame( true )`, uDirtSeat) the rule is tighter: all but the skin's outside is clean. Steering wheel and
  helmet take no dirt, wheels always do, the F1's open tub goes by name (`OPEN`). `dirt.frame()` must run after the car is
  placed and before the picture (drive, replay, photo): it ran before and lagged a frame. Same day: the M5's dark paint was
  taken for glass and the Fiesta's livery was drawn over the dirt, so neither got dirty.
  Check after a new car: `npx vite --port 5199`, `python3 scripts/wash/cabin.py id,id OUTDIR mark` (dirt in magenta).
- **Mask**: a 64 x 32 texture over the car (along it; across it unrolled from the left sill over the roof to the right sill)
  multiplies the dirt. `spray()` (the gun) rubs it out, `wipe( f )` (brushes, hand wash) clears from the nose back,
  `settle()` turns what is left into the new level (a wash left half done), `clean()` ends a wash.
- **The list**: `python3 scripts/wash/osm.py Tallinn.osm.gz wash-osm.json` (bbbike extract: washes, fuel stations, the
  buildings and drivable ways within 90 m), then `SHEETS=dir python3 scripts/wash/wash.py wash-osm.json` writes
  src/wash-data.json and check sheets (the plan over the 10 cm orthophoto, 16 a sheet: red drive-through, blue self-service,
  yellow hand wash, white = the way in, green = the way out). Needs `pip install pyproj shapely pillow`. 18 Dec: 80 washes
  (29 drive-through, 34 self-service, 17 hand). Kinds by tags and name; a roof's bays lie along its long side; a mark in a
  fuel shop becomes a lane across the building at its nearer end; a hand wash needs a name, a building under 6 000 m2 and
  paved ground (read off the photo) 4 m off the nearest wall. scripts/wash/wash_fix.py: `DROP` (inside shopping centres,
  places that came out on a roof or a lawn, truck washes are dropped by name), `SET`, `ADD` (fuel stations tagged
  car_wash=yes with no wash mapped: the wing was read off the photo; Kristiine).
- **Keys**: ( 64 m cell x 4 + kind ) x 4, stable across rebuilds like the stations'. Chain (`ch`) for the collection: Jazz
  Pesulad, Circle K, Olerex ...; a wash of no chain counts under its kind's name.
- **Buildings** (src/wash.js): a drive-through is the game's own hall on its rectangle (walls, flat roof, a door a lane, the
  band with the name, brush stations, rinse curtains, a signal lamp); self-service is a roof on columns with partitions
  (`parts`, hidden while the gun is out: they would stand between the camera and the car); a hand wash is a marked place
  and a board. `WASH_CUTS` (world.js passages, open cuts) take the map's building away under a hall or roof, 2.5 m further
  in front of doors (the map's block is often bigger than the outline: a slice of wall stood across the door of the Jazz
  hall on Tartu mnt); `WASH_PHOTO_CUTS` do the same to the photo walls (facades.js). Solid parts go into the world's
  nearest-point test like the fuel stations'. Chain colours: the fuel chains as on their stations (fuel-kit.js), Jazz blue
  (NOT checked against the brand, their site gives no colours), everything else a dark band. Plain lettering, no logos.
- **Kristiine** (`cut` 0): the lane runs through the hand-built shop (fuel-kristiine.js `WASH_C`, `WASH_W`, `WASH_H`: the
  front and back walls are open there, the lane has its own walls and ceiling). wash.js only adds the equipment.
- **The three washes** (wash.js `tick`, free roam only; a race start, the menu or a map trip `cancel()`s):
  drive-through: nose towards a door within 7 m, under 30 km/h: `seq`, main.js calls `wash.drive` instead of
  `vehicle.update` (the car is put on the lane by the clock, as the benchmark does), handbrake skips; `thru` 0: in, 5 s,
  backs out. Self-service: stand in a bay 0.8 s: `gun`, the car is held, the ray through the aim (pointer, right stick)
  against the car's box sprays the mask, the steering turns the camera, 90 % clean ends it, throttle leaves early (what is
  left stays). Hand wash: stand on the place 1.2 s. The jet's hiss is filtered noise made in the browser, no sound file.
- **Reward** (modes.js `washed`): a new wash `found.wash` (store `wash1`, /api/found `more.wash`, table found kind 'wash')
  XP.wash 75, a chain 300, all 1 000. A car that came in at least a quarter dirty and left clean: `xp.shine()`, +25 % XP
  for 300 s on top of the full tank's (xp.js: the two add up to +50 %), and XP.rewash 10 at a wash already found (once in ten
  minutes a wash). A clean car earns only the first find: nothing to farm.
- **Shown**: light blue discs on the minimap and the big map (kinds.js `wash`), the row Pesulad in Sõida > Avastused (index 4)
  with its page, a tile on the career page. No light pillars (Martin, 13 Dec: no more pillars in the city).
- Tests: `node scripts/wash-test.mjs` (in npm test); `python3 scripts/wash/play.py OUT` plays all four flows in a browser
  against the proxy dev server and prints dirt, finds and XP.
- Not done: dirt on other players' cars in the live city; the hand washes' doors on the buildings (only a place and a board);
  wash sounds other than the gun's hiss; no check on a phone.

- **The west (20 Dec 2026)**: five more (85): Alexela Paldiski (self-service, Martin's word), Keila: Olerex, Circle K, Linnapesulad, Jazz. Keys of places west of x -20 km are negative: the worker's /api/found takes them now (they were dropped in silence).
