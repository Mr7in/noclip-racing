---
paths:
  - "src/wheels.js"
  - "src/wheels-data.json"
  - "src/tuning.js"
  - "src/aero-disc.js"
  - "src/crates.js"
  - "src/workshops.js"
  - "src/shopcard.js"
  - "src/shopcard.css"
  - "src/part-fx.js"
  - "src/engine-kit.js"
  - "scripts/icons/engine.*"
  - "src/workshops-data.json"
  - "scripts/workshops/**"
  - "scripts/icons/parts.*"
  - "public/aero-parts.webp"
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

## Stage 2: spoilers and part crates (19 Dec 2026; the spoilers are gone since 20 Dec, evening: see the last section)
- **Eight spoilers** (src/spoilers.js, public/models/spoilers.glb 218 KB, src/spoilers-data.json), built by
  scripts/models/build-spoilers.mjs from four CC BY files (raw: scripts/models/raw/spoilers/, from Martin's Downloads as the
  wheels): five rows of DevPoly3D's pack (`P( id, name, z0, z1 )` picks a row by its z; `ALL=1` builds all ten to look at),
  JollyFox's (its three materials are the same white in the file: `mat` makes carbon, metal and a body-colour blade),
  Socksthecat's, samceir's (21 000 triangles, `tris: 6000`). Normalised: span 1 along X, feet at y 0, nose +Z, feet's middle at
  z 0. Names are the game's own (Ducktail, Club Sport, Street Wing, Touring GT, Step GT, Time Attack, Twin Deck, Circuit Type 1).
  `paint` in the data = material names that take the car's colour.
- **Where a wing stands** (car.js `setSpoiler`, `SPOILER_AT`): rays straight down 0.2 m in from the tail find the deck and how
  wide the body is there; the wing's span is 96 % of that, its feet stand on the lower side. `roof: 1` (Volvo estate, both
  Golfs, RS2) scans forward from the tail for the roof's rear edge and stands the wing there, 74 % of the body wide.
  `false` = no spoiler offered: **the 18 cars whose own wing is part of the shell** (22B, Sierra, 911 Turbo, Evo VI, Celica,
  R34, Yaris, F40, 190E Evo, Delta, Quattro, 205 T16, Fiesta, Fabia, i20, Ioniq 5 N, N Vision 74, Batmobile) and the F1 car.
  Eleven cars take one. Taking a car's own wing off needs the wing as its own mesh in the model's build: not done.
  Everything is measured **in the body's own frame as it stands**: the garage car is turned on the turntable and its shell
  dropped by the ride height (`setDrop`); a world box of a turned car put the wing a metre behind it, and the drop was
  counted twice. The wing is in `plates`, so it drops with the shell. Check: `python3 scripts/icons/spoilers.py cars out.jpg
  <spoiler> <car ids>` (the mount is printed over each car), `solo` for the wings alone, `tiles` -> public/spoilers.webp.
- Garage: a tab of its own, **Tiivad** (`#gsp`, tiles as the wheels'), hidden for a car without (`nowing`). `S.spoilers` per
  car, store `spoilers` (in cloudsave's SAVE_KEYS). A locked one can be looked at on the car (`gsPeek`).
- Unlocks (tuning.js `SPOILER_UNLOCKS`, Martin's split): Ducktail level 4, Club Sport 10, Street Wing 18; Touring GT and
  Step GT in crates; Time Attack a circuit, Twin Deck a workshop, Circuit Type 1 the Live city (those three and the ten
  wheels of the same kinds still cannot be won: they come with the workshops and the later stages).
- **Part crates** (src/crates.js): six, each one part (Deep Dish 13, Infinity M7, Comet FF, Pony 64, Touring GT, Step GT).
  A dark box with a yellow band turning over the street; put up within 170 m, taken by driving up to it (4.2 m) outside a
  race; 250 XP (kind `crate`), a toast with the count. No pillar, not on the big map; the minimap shows a yellow box within
  250 m (map.js `crates`). The part goes into `partsOwned` / store `parts` (on the account's save; a progress reset clears it).
  Places: Kalasadama tn beside Linnahall, the tip of Kopli peninsula, Kõrkja tee by the Pirita convent, Soone tn in Nõmme,
  Silluse tn in Lasnamäe, Köömne tn in Lilleküla. They were found by spawning beside a place I named by its coordinates and
  taking the street point the game put the car on, so two are not at the landmark I aimed for (the old airfield, the
  hippodrome): move them when Martin names better hiding places. Seen in the game: the Nõmme and Lasnamäe crates; the pickup
  was tested by calling `crates.update` at a crate's place, not by driving into one.
- Not done: spoilers on other players' cars in the Live city, a spoiler's effect on the handling (none, it is cosmetic).

## Stage 3: car repair workshops on the map (19 Dec 2026)
- Martin: not tuning shops, ordinary car repair workshops, about 20, spread evenly over town, real names; a door, the car
  drives in and a tuning view opens, as in GTA. Twenty are in (src/workshops-data.json, src/workshops.js).
- **The list**: `python3 scripts/workshops/osm.py Tallinn.osm.gz shops-osm.json` (the bbbike extract, as the washes; curl
  reaches download.bbbike.org from the workspace) takes every named shop=car_repair (199 on 19 Dec) with the buildings and
  drivable ways round it; `python3 scripts/workshops/pick.py shops-osm.json` writes the data. A workshop is taken when its
  building has a wall of 5 m or more with 10 m of clear ground before it and a drivable way within 35 m; the door stands on
  that wall under the mapped mark. Left out: names that are only a trade, tyre / glass / inspection / detailing places,
  lorry workshops, everything outside the city. One per name, then farthest point first (116 candidates -> 20).
  Needs `pip install pyproj shapely`. Pirita, Kopli and the Old Town have none: OSM has no workshop there that passes.
- **Checked in the game, not on a photo**: `python3 scripts/workshops/check.py [shots_prefix]` (dev server on 5199) stands
  the car before every door and asks the game whether the wall was found, whether anything solid is within 1.5 m of the
  way in (12 m out) and whether the ground steps. Failing ones go to scripts/workshops/bad.json, which pick.py skips: pick
  and check again until none fails. 19 Dec: all twenty passed the first time.
- **The door** (workshops.js `build`): a frame, a dark doorway, the door rolled up, a board with the real name and
  AUTOREMONT, yellow lines and chevrons on the ground; five draws, put up within 230 m. The game's wall is not exactly
  OSM's: `seat` reads the collision point straight ahead of a point 5 m out (`world.closest`) and moves the door onto it
  (up to 2.3 m on the twenty), trying again until the building's chunk is in. The game's own shop sign for the same place is
  dropped (shopsigns.js). No parked car in the way in (`shopKeepOut` in main.js keepOutOfTheWay).
- **Driving in** (`tick`): inside the lines, within 4.4 m of the wall, moving into it slower than 50 km/h, outside a race:
  `onEnter`. main.js opens the garage as from a drive (`openGarageFromDrive`, tab Veljed) with `shopAt` set; "Sõida edasi"
  puts the car 9 m before the door, nose out (`workshops.out`). It counts again only after the car has left the doorway.
  The tuning view is the menu's garage, not a room of the workshop's own: an interior is not built.
- **Workshop tasks are visits** (my reading of "töökoja ülesanded", not Martin's words): store `shops` (on the account's
  save; cleared by a progress reset) holds the workshops driven into; tuning.js `n` on a `src: 'shop'` part is how many
  different ones open it: Rotary Seven 3, Twin Deck 8, Trail Six all 20. A first visit gives 100 XP (kind `shop`).
- Map: kind `shop` (kinds.js: tan, a spanner), a disc on the minimap and the big map (grey once visited), a row in the
  legend, "Lähim töökoda" in the navigation panel.
- Seen in the game: eight doors on a sheet, one drive in and out by keyboard (Hiteh). Not seen: the other twelve doors
  (the check passed them by numbers only), a pad, a phone, a real GPU.

## Stage 4: locks that read, car-wide wings, the toolbox crate, aero parts, forty workshops (20 Dec 2026)
- Martin's feedback of 20 Dec (project doc claude/tuuning-skoop.md, "Martini tagasiside ja otsused 20.12.2026"): payments last;
  locked parts grey with their source; a part shows what it does (PI once claude/autoklassid-pi-skoop.md is in, by another
  developer); wings at least the car's width; side skirts, splitter, hood scoop, aero discs; wings and aero parts change the
  driving inside the 15 % cap, so a paid pack must never open them; twenty more workshops, the west too; no firm names.
- **Locked tiles** (menu-v4.css, end): the picture at 28 % and grey, a dashed striped card, a lock in the corner; the last line
  is `srcTag` (main.js): open = a tick and "Sinu oma" (aero: "Peal" when on), locked = the source's icon and colour
  (`em[data-src]`: xp yellow star, crate orange, track purple flag, shop tan spanner, live blue) and its words; the tile's
  title and the line under the grid say the whole condition (`lockText`). Grayscale alone did nothing: the wheel and wing
  pictures are grey already.
- **Wing span** (car.js setSpoiler): the shell's widest point in a slab 0.25..1.1 m from the tail above 30 % of its height,
  times 2 (roof wings 0.92 of it). Scaled wide only: the height and the chord stay those of a 1.3 m wing
  (`scale.set( w, min( w, 1.3 ), min( w, 1.3 ) )`); a uniform scale made 1.8 m wings 40 % taller and thicker. Supra 1.81 m
  (was about 1.3).
- **The crate** (crates.js `build`): a red steel toolbox 2.2 x 1.1 x 1.1 m (proto 1.6 m scaled 1.4), lid, handle, drawer
  lines, steel corners, a hammer and a wrench on the lid, a round badge with the two crossed on both long sides (canvas).
  Turns slowly 0.45 m up; taken within 5.5 m. No pillar (Martin: it stays hidden).
- **Part effects** (tuning.js `PART_FX`, `tunedSpec`): fractions of the car's own grip, power and brake force, drag added to
  `cda`. The game has no downforce, so a wing is grip plus drag. selectCar gives the driven car `tunedSpec( spec, parts )`;
  a change in the garage calls `respec()`. drive.js reads `spec.brakeK` (brakeF, brakeR) and `spec.powerK` (engine torque).
  **The Jolt model reads neither** (it builds from carsetup.js setupOf): only grip and cda reach it. The most a car carries
  (Time Attack wing and all four aero parts) is grip +4.6 %, power +2 %, brakes +6 %. Times set with parts on count on the
  same boards (Martin, 19 Dec). The tile shows the effect in words (`fxText`) until the PI exists.
- **Aero parts** (car.js `setAero`, built from each car's own shell in the body's frame, as the wing): the splitter is a 22 mm
  carbon plate following the front bumper's face 6 cm out and 30 cm under it, with end plates (rays up to the bumper's
  underside, then back along the width); the skirts are one straight body-colour piece per side between the wheel arches at
  the sills' median height and width (rays up under the sill, then in from the side); the scoop is a body-colour wedge over
  the front axle at the bonnet's height and slope (two rays down), its dark mouth forward; the discs are a fan face
  (canvas) on the outer face of whatever wheel is fitted, turning with it (set again after a wheel change: fitWheels). All
  cars but the F1 car (`carAero`); no scoop where the model has one (`AERO_NO`: 'Cuda, 22B, Evo, GR Yaris, Delta, 205 T16).
  Check sheet: `OPT='{"aero":{"splitter":1,"skirts":1,"scoop":1,"discs":1},"front":1}' python3 scripts/icons/spoilers.py cars
  out.jpg aero <car ids>`. Seen on Supra, M3 E30, Golf Mk2, M5, 'Cuda, 850 T-5R; not every car.
- Garage tab **Aero** (`#gae`): four tiles, each on or off for this car (`S.aero[ car ]`, store `aero`, on the account's
  save), a locked one is shown on the car while picked (`gaPeek`). Unlocks (`AERO_UNLOCKS`, mine, not Martin's): splitter
  level 6, skirts level 12, scoop 5 workshops, discs 12 workshops.
- **Forty workshops** (workshops-data.json): the twenty of 19 Dec keep their ids (visits are stored by id) and twenty more
  are added farthest point first over the whole playable area (scripts/area.json, 150 m in from its edge), workshops with
  or without a name. The west came from Overpass: overpass-api.de resets from the workspace, the mirror
  https://maps.mail.ru/osm/tools/overpass/api/interpreter answers. Query for scripts/workshops/osm.py:
  `[out:xml][timeout:120];nwr["shop"="car_repair"](59.12,23.9,59.6,24.65)->.s;(.s;way(around.s:90)["building"];way(around.s:90)["highway"];);(._;>;);out body;`
  (gzip it). **Paldiski has no workshop in OSM**: its door is on the Põllu 11 garage rows (hand candidates, `note: hand`,
  a 7.5 m clear front instead of 10). Four failed the game check (no wall found, something in the way in) and are in
  scripts/workshops/bad.json; all forty pass. Do not edit src/ while check.py runs: vite reloads the page and the check
  dies ("Execution context was destroyed").
- **PI of a part** (20 Dec 2026, the PI landed the same morning: .claude/rules/classes.md): `node scripts/pi/parts.mjs`
  measures every car with one part at a time in its data (part-fx.js `tunedSpec`, the same `measure()` and reference lap as
  the factory index) and writes src/pi-parts.js (`PART_PI[ car ][ part ]`, 30 cars x 12 parts, 4 minutes). The physics
  wanders a few points between runs: a part under 0 is written as 0 (the aero discs on a Golf). A car's index with its parts
  (main.js `tunedPi`) is the factory figure plus the parts' points, a sum, not one run with all of them. It is on the garage
  badge, first on every wing and aero tile ("+35 PI"), and sent with times and scores (account.js `usePi`). Wings give 5..41,
  the four aero parts together about 30..60: an Evo VI (947, B) with the big wing and the aero goes to A. **Run parts.mjs
  again after a change to the handling, a car's data or PART_FX** (it is not in npm test: too slow). part-fx.js has no imports
  so node can load it; build.mjs runs only as a script now, so parts.mjs can import its lap.
- Not done for the PI: the Live city tag still shows the factory index (live.js does not send the parts), and a board keeps one
  row per (user, track, car), so a tuned time replaces that car's factory time and leaves its lower class (classes.md says
  the class must go into the key; not done here).
- **No names**: the board says AUTOREMONT (yellow), toasts and the navigation say "Autoremont"; `n` stays in the data as a
  note. Analytics send the workshop's id.

## Stage 5: engine parts in three stages (20 Dec 2026)
- Martin: six kinds (turbo, exhaust, ECU, weight, tyres, brakes), each Street / Sport / Race, all at once, a picture for each,
  and the sound, the feel and the car's look follow the parts. Data: tuning.js `ENGINE`, `ENGINE_UNLOCKS`; a part's id is
  kind + stage (`turbo2`), one stage of a kind on at a time: `S.engine[ car ] = { turbo: 2 }` (save key `engine`).
- **Names follow the car** (`engineSort`): no turbo from the factory = Kompressor; electric = Inverter and Aku jahutus. The F1 car
  takes none (`carEngine`). A car's own data never changes, only the copy from part-fx.js `tunedSpec`.
- Open by XP level (exhaust, ECU, turbo) or by workshops visited (brakes, weight, tyres); levels and counts are Claude's proposal.
- **The cap**: every Race part with the biggest wing and aero gives 3.7..4.4 % of a lap (eight cars measured), limit 5 %. After a
  change to `PART_FX` run `node scripts/pi/parts.mjs` (about 8 min). Worker `cleanPi` / live.js `piOk` let +320 PI through; the most
  any car can reach is +275 (M3 E36).
- Feel: turbo = power from mid revs up and more lag (`spoolK`), exhaust = top end, weight = `mass`, brakes = force and `stopK` (the tyre
  was the limit, so force alone gave nothing).
- **Sound**: engine-voices.js `tuneVoice` (turbo, exhaust, ecu stages). main.js `voiceCfg` keys the voice by car and stages. A
  supercharger's boost is made from revs and throttle for the ear only. Electric: the inverter raises the whine in `evSet`. Check:
  `CHECK=1 FX=0 PARTS='{"turbo":3,"exhaust":3,"ecu":3}' node scripts/audio/engine-render.mjs` (FX=0 as in the game, which plays
  recorded bangs). The old free "Summuti Tehase / Sport" setting is gone.
- **Look**: car.js `setEngine( { exhaust, brakes } )`, after setWheels. Tips sit where rays from behind hit the car's own pipe (`TIP_Z`);
  models whose pipe is not at `D.exhaust` have a hand fix in `TIPS_AT`. Batmobile, Roadster and electric cars get no tips. Check a car:
  scripts/icons/spoilers.py with `OPT='{"low":1,"engine":{"exhaust":3,"brakes":3}}'`.
- Pictures: scripts/icons/engine.html + engine.py -> public/engine-parts.webp, nine rows (`ENG_ROW`) by three stages.
- Not done: other players' parts are not drawn on their cars in the Live city (only their index shows); the power and weight figures in
  the garage stay the factory ones. Not checked: a real phone, the sound by ear, frame rate on a real device.

## The workshop's card: no jump into the menu (20 Dec 2026, afternoon)
- Martin: driving in threw the player into the menu's garage and nobody knew what to do there. He wants to see what he has unlocked
  and how far the next parts are, and one question: install it? This replaces "Driving in" of Stage 3.
- src/shopcard.js is only the page (a card beside the car, a sheet at the bottom of an upright phone); main.js `shopOpen` fills it.
  The game stands still behind it as behind the results screen (`paused = true`, `navRoot`, `setPaused( false )` / Esc / B = leave).
  Keys and buttons held from the drive in count for nothing for 0.7 s, and key repeats never.
- Parts on the card (`shopOffers`): won by any way, fitting this car, not on it, not asked about on this car before. One per place:
  the highest stage of an engine part, the newest wheel or wing. All ticked; a tick can be taken off. A wheel or wing chosen before
  the car's first visit is not offered a replacement unless it opened just now. Store `shopAsked` ({ car: [ ids ] }, the twelve
  cars seen last, on the account's save): "Mitte praegu" is not asked again, the part stays in the garage.
- Progress: workshops visited n/40, the next two or three workshop parts and the next level part with bars, parts open of 46.
- Any answer puts the car before the door, nose out (`shopLeave`, `shopOut`). "Ava garaaž" is the old way into the menu, by choice.
- Analytics: `shopcard` open / install / no / garage.
- Checked in the game (headless): a first part, ten at once, a second visit, the garage and back, 390 x 844, 844 x 390. Not checked:
  a pad, a real phone.

## No wings, skirts or scoops; Hiireform discs; one Upgrades page (20 Dec 2026, evening)
- Martin, seeing the aero parts on the cars: poor quality. Cars that already have aero (rally cars, bodykits) took them too: two wings,
  a hood scoop on the Roadster's windscreen and over the Quattro's vents. He chose (of two proposals): **wings, side skirts and the
  hood scoop go, from every car; the splitter stays** (it fitted nearly all); aero discs of the game's own brand **Hiireform**
  ("hiireform", not the real Rotiform), **on the front wheels only** because the front brakes need the cooling; aero and engine
  parts on one garage page, **Upgrades** (the tab is `data-c=engine`; `#gae` sits under `#geng`).
- Gone: src/spoilers.js, spoilers-data.json, public/models/spoilers.glb, spoilers.webp, build-spoilers.mjs, car.js setSpoiler /
  SPOILER_AT, the Tiivad and Aero tabs, the store key `spoilers` (and from cloudsave's SAVE_KEYS), the wing credits.
- **The discs** (src/aero-disc.js): three looks of one part, Turbiin (`discs`, the old part's id, so who had it keeps it), Pilu
  (`dslot`), Ring (`dring`). A flat plate with real openings (ExtrudeGeometry with holes, bevelled), the lettering and a small side-on
  mouse in its own canvas picture, laid flat on the face (uv = xy); one draw per wheel. car.js setAero puts it on wheels 0 and 1:
  radius = the tuned rim's (`tuned.rim`) or 0.66 of the tyre (`DISC_R` corrects a factory rim), its back on the farthest point
  inside that radius, at most 2 cm in from the tyre's side. Seen on all 30 cars: scripts/icons/parts.py, `OPT='{"aero":{"dslot":1},"wheel":1}'`.
- Effect: the three are one part for the physics and the index (part-fx.js `fxId` -> `discs`: brakes +6 %). S.aero[ car ] holds at
  most one of a `slot` (tuning.js AERO; main.js `aeroWith`).
- **The splitter** now finds the chin as the lower quarter of 20 rays up under the nose (one ray hit the roof of the Supra's and
  the Delta's openings) and its lip is the outer hull of the face points (rays into a grille made it ragged). Not on the Pikes Peak
  205 (its own front wing) or the Batmobile (`aeroFits`, tile "Sellele autole ei sobi"). Check: `OPT='{"aero":{"splitter":1},"nose":1}'`.
- Unlocks: splitter level 6, Turbiin level 10 (mine), Pilu and Ring in the crates that held Touring GT and Step GT; the An-12's
  crate (held Circuit Type 1) has Ice Stud now (it was the Live city's, which gives nothing yet). Whoever found a crate when it held
  a wing has its new part (main.js `PART_NOW` at load).
- PI: pi-parts.js lost the wing, skirt and scoop columns by hand (the others measured unchanged, no new run needed).
- Achievement 166 counts the discs (`=discs`, 1/2/3, "Hiir rattas"); its icon is a disc now (the emblem shape of that number too).
- Tiles: public/aero-parts.webp, `python3 scripts/icons/parts.py tiles` (AERO's order).

## Real sizes on the wheels page: inches and mm (23 Dec 2026)
- Martin: no S / M / L / XL, the rim's real inches; the tyre's width in mm; "Tehase" did not fit on its button.
- wheels.js `wheelSizes( car.wheels )` (car.js getter `wheelSizes`): the four rim steps rounded to whole inches of this car's tyres,
  the three widths to a tyre size ending in 5; two widths ("285/325 mm") only where the axles differ by 12 mm or more ('Cuda, N Vision
  74, Batmobile). **What is drawn is exactly what the button says** (`lip`, `mm` into `tunedWheel`). The store still holds steps, so old saves stay.
- A `whole` wheel now takes the chosen width exactly (its three width buttons used to do nothing when its own shape set the width).
- The widths come from the game's car models, some of which stand on wider tyres than the real car (RS2 295, GR Yaris 305).
- `.swc.txt` (a word among the colour swatches) must be `width:auto` in every rule that sizes `.swc`.

## Locked parts show how far they are (23 Dec 2026)
- Martin: on the garage's upgrade page a locked part must also show the progression, how many workshops are still to be opened. `srcTag` (main.js):
  "3 / 10 töökoda" or "Level 3 / 16" and a bar along the card's foot in the source's colour (`.wcard.prog`, `--pg`; menu-v4.css), on the wheels' page too.
  Crates, circuits and the Live city have no count, so no bar.

## Ten more wheels, the daily streak's (26 Dec 2026)
- A second file, wheels2.glb, and `wheelPack( id )` / `wheelsReady( id )` go by the wheel. `src: 'streak'`, `d` = the day. See streak.md. They are in no workshop, crate or level.
