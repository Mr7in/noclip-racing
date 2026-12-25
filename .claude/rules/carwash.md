---
paths:
  - "src/wash.js"
  - "src/dirt.js"
  - "src/windscreen.js"
  - "src/coinwash.js"
  - "src/wash-show.js"
  - "src/wash-hand.js"
  - "src/wash-ways.js"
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
  `settle()` turns what is left into the new level (a wash left half done), `clean()` ends a wash. Since 23 Dec the texture is
  RGBA: r the mask, g the foam to be seen, b the wax (`up()` packs `mask`, `foam`, `wax`; never set `tex.needsUpdate` by hand).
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
  against the car's box is where the jet lands, the steering turns the camera; what happens then is Mündipesu (below). Hand wash: stand on the place 1.2 s (the show: The invisible crew, below). The jet's hiss is filtered noise made in the browser, no sound file.
- **Reward** (modes.js `washed`): a new wash `found.wash` (store `wash1`, /api/found `more.wash`, table found kind 'wash')
  XP.wash 75, a chain 300, all 1 000. A car that came in at least a quarter dirty and left clean: `xp.shine()`, +25 % XP
  for 300 s on top of the full tank's (xp.js: the two add up to +50 %), and XP.rewash 10 at a wash already found (once in ten
  minutes a wash). A clean car earns only the first find: nothing to farm.
- **Shown**: light blue discs on the minimap and the big map (kinds.js `wash`), the row Pesulad in Sõida > Avastused (index 4)
  with its page, a tile on the career page. No light pillars (Martin, 13 Dec: no more pillars in the city).
- Tests: `node scripts/wash-test.mjs` (in npm test); `python3 scripts/wash/play.py OUT` plays all four flows in a browser
  against the proxy dev server and prints dirt, finds and XP.
- Not done: dirt on other players' cars in the live city; the hand washes' doors on the buildings (only a place and a board);
  brush sounds in the halls; no check on a phone.

- **The west (20 Dec 2026)**: five more (85): Alexela Paldiski (self-service, Martin's word), Keila: Olerex, Circle K, Linnapesulad, Jazz. Keys of places west of x -20 km are negative: the worker's /api/found takes them now (they were dropped in silence).

## Mündipesu: the self-service wash as a game (23 Dec 2026)
Martin: "the start and the mechanic are very good, but going to the wash is unpleasant, not a cool minigame; build something
more engaging". He picked the coin wash of the three ideas offered; **a duel of two bays side by side in the live city is
his next step for it, not built**. Scope and open ends: project doc `claude/mundipesu.md`.

- **Rules: src/coinwash.js** (no three.js, no DOM; scripts/wash-test.mjs plays it with a steady hand). A coin buys `TIME` 60 s.
  Three programs: Vaht soaks (`dirt.foam`), Survepesu takes the dirt off (`dirt.mask`), at `DRY` 0.28 of its speed and
  `DRYPTS` 0.35 of its points where no foam has been, Läige (`dirt.wax`) only on clean cells. Seven panels (`PANELS`, cells by
  place on the mask; the wheels are the strip under 0.72 of the side at each axle, `WHEEL` half speed); one with under 6 % left is
  clean at once (chime, 25 points). The multiplier: + 0.25 every 1.2 s of unbroken useful work up to x3, 0.5 s of nothing
  ends it. 10 points a second left once all is clean. Medals `MEDAL` 700 / 1100 / 1450: the test holds that a rinse alone
  stays under silver, foam and rinse is silver, all three in time is gold. Change a rate: run the test, it prints the scores.
- **In the game: src/wash.js** (`gunTick`, `gunEnd`, `coin*`). 1.5 s "MÜNT SEES", then the clock. Programs: keys 1 2 3 (caught
  before the game's keys), the three buttons (the only part of the board that takes the pointer), the handbrake steps on
  (pad, phone). The aim at the picture's edge turns the view too, so a mouse or a finger alone gets round the car. The
  throttle ends it after 2.5 s. The driving HUD is off (`body.coin-on #hud`); the bay's partitions and columns (`parts`) are
  hidden, the roof hangs for that minute. Sounds are made in the browser (`tone`, the hiss's filter moves with the program).
- **Look**: foam and wax are in the dirt shader (`uDirtFx`: x on, y the shine left, z the foam's creep). Only the driven car, no
  new draw call or texture unit. A waxed car shines for `GLOSS_M` 3 km (`dirt.gloss`, this session only), fading over the last 800 m.
- **Reward** (modes.js `washed( w, before, full, res )`): 90 % clean counts as a full wash as before; gold makes the clean-car
  boost + 35 % (`xp.shine( 1.4 )`), else + 25 %. Store `coin1` { best, n, medals }; a new best goes to the board `wash.mynt`
  (worker SCORE_BOARDS), shown on Sõida > Avastused > Pesulad, whose page says how it is played.
- Check in a browser: `python3 scripts/wash/coin.py OUT [W H]` (pictures of every step; it gives the clock more seconds, the
  software renderer is slow).
- Not done: the duel; achievements for it (the list is fixed at 200); a phone or a pad in the hand (the phone's layout was only
  seen in a 844 x 390 window); glass takes no foam (transparent materials are not patched).

## The show in a drive-through, missing washes, broken doors (23 Dec 2026)
Martin: "the automatic washes and wash streets need a cooler animation, more eye candy; many stations that really have a wash
have none; at some the way in or out is broken, a thing in front or a wall across; maybe Sketchfab has objects for the washes".

- **Two kinds, as the real ones are (src/wash-show.js `buildRig`).** Portal (a hall under `TUNNEL_MIN` 20 m, or one with its far
  end shut): the car stops under a gantry (two fluted side brushes that follow the car's flank, a roof roller that follows its
  roofline, spray bar, blowers) that runs over it four times, `PASS` 2.5 s each: foam, brushes, rinse, dry; the doors roll down
  for it (not at Kristiine, the lane is in the shop's own building). Tunnel (pesutänav): nine stations in a row, pre-soak,
  foam, hanging cloth, side brushes, roof roller, side brushes, rinse, wax, blowers; the car is carried through.
  The rig's frame: x across, y up, z the way the car goes; `start()` turns it round for a car that came in at the far end.
- **On the car**: src/dirt.js `band( 'mask' | 'foam' | 'wax', f0, f1, val )` over a stretch of the car (0 nose .. 1 tail), `flush()`
  once a frame; the dirt goes at the rinse, not at the brushes (`up()` shows foam only where dirt is left). `glow( r, g, b, k )`:
  the stage's colour on the paint's rim (`uDirtGlow`) (not on the foam). `roofAt( z )`, `sideAt( z )`:
  the car's own outline from the skin `attach` measured. After a wash the car shines for 0.6 `GLOSS_M`.
- **No lamp is added** (a new lamp recompiles every lit material): unlit strips along the walls and on the gantry, an additive
  floor plane, the glow on the paint. Drops: one `Points` for the whole game (460, `few()` from main.js: 0.4 on tiers 0..1, 0.55
  on 2), in the scene only while a wash runs. Sound: three bands of one noise made in the browser (water, brushes, blowers).
- **Cameras**: `wash.show` (main.js updateCamera) hands the picture to `Rig.camera`: cuts between places inside the hall, never a
  move through a wall; the last one outside, held 1.3 s after the car is free (`hold`: the chase camera started inside the wall).
  The driving HUD is off (`body.wash-on #hud`), a bar of the stages stands at the bottom (`barShow`, names in i18n.js).
- **On sloping ground** the rig lies along the ground's line through the two doors (`pitch`): the car rides the ground, not the
  hall's level floor (Jazz at Ülemiste: 0.9 m end to end).
- **Cost**: a lane at rest is 7 to 10 draws within `DETAIL` 110 m; sheets, drops and the floor light only during a wash. Not
  measured on a real GPU here (software renderer); the map constitution's freeze stands, Martin asked for this by name.
- **The pay terminal** by every drive-through's way in: public/models/washterm.glb (15 kB, 160 triangles), Sketchfab "ATM Car Wash"
  by ganic30 (CC BY), scripts/models/build-washterm.mjs. Looked at and not used: "Free Low-Poly Gas Station Props" (a static gantry,
  the game's own moves), "Car Wash/Cars - high poly" (a toy, 168 000 triangles). `scripts/models/glb-check.py` shows any glb.
- **Missing washes**: the chains' own lists (circlek.ee/pesulate-asukohad: 20 in the game's area; map.olerex.ee: 14) against the
  game. Added, wing told on the 10 cm photo, `guess` 1 (which end is the way in is not known; both are open): Circle K Peetri,
  Sõle, Laagri, Veskimöldre, Olerex Sõpruse pst 261. **Not added, the wing cannot be told from above**: Circle K Iru, Circle K
  Lauluväljaku (opened May 2026, after the photo), Olerex Linnu tee, Tammsaare tee 53a, Viimsi, Peetri (the yellow bars there are
  the drive-in hatch's), Olerex Väo (no station in the game). Alexela and Neste list no automatic wash. 90 washes now.
- **Broken doors: `python3 scripts/wash/doors.py OUT [key ...]`** puts the car 9 m outside every door, takes a picture and probes
  the way (`gap` under 1.2 m: a car does not pass). What it found and what was done:
  - an open cut put a wall across its own end where the map's block went on past it: `WASH_CUTS` carry an eleventh number,
    the ends that are doors (passages.js `passageCaps`: no wall there). Olerex Vabaduse pst, Smuuli, Circle K Tammsaare.
  - another cut's closing wall stood in the lane (the fuel roof's beside Olerex Keila's wash): world.js drops closing walls
    inside `washLane()`.
  - a fuel roof's column and island, a price pylon in the way: src/wash-ways.js `washWay()`, asked by fuel-kit.js (the pylon
    steps aside to the nearest free place). Circle K Petrooleumi.
  - data (wash_fix.py): Aqua Haabersti and Olerex Vabaduse pst back out (thru 0, the far end meets a building); Circle K
    Petrooleumi 14 m, not 20; Smuuli Jazz Pesutänav is the whole building, 44 m, both ends open; Circle K Tammsaare's door looks
    east (a guess).
  - Do not edit src/ while doors.py runs: the dev server reloads the page and the pictures show the menu.
- `python3 scripts/wash/thru.py OUT [key ...]`: a picture every 1.5 s of a whole wash.
- Not done: the seven washes above; fences give way and are not probed (a railing stands across Circle K Petrooleumi's way
  out); glass takes no foam; no check on a phone or a pad; the sound was not heard (no audio in the test browser).

## Dirt by surface, wheels that turn with their dirt, the windscreen and its wipers (25 Dec 2026)
Martin: "on the F1 the dirt on the wheels stands still, it breaks the illusion of moving; on asphalt the car still gets dirty too
fast, maybe only the sides a little; different surfaces should bring different dirt: gravel dust, grass and earth mud, most round
the wheel arches and the tail; the windscreen gets dirty and wipers start by themselves". This replaces the one level and one
colour (`RATE`, `TONE`, `col`) of the first section; the washes, the mask and the cabin rule are as they were.

- **Three layers a car** (src/dirt.js): `film` (asphalt: grey sills, behind the wheels, the tail, never the bonnet or roof; slows
  towards `FILM_CAP` 0.4, `DIRT_M` 160 km at the first metre's rate, so asphalt alone never makes a really dirty car), `dust` (gravel 17 km to
  full, sand yellower: `sand`), `mud` (grass 14 km, sand / earth road 10 km as 70 % dust, 30 % mud). `SOFT` is the table. Over 1 in all, the others
  give way (`lay`). `lvl` is the sum, still what achievements, washes and the menu read; setting it scales the layers. Store
  `dirt1`: [ lvl, film, dust, mud, sand, wheels' film, dust, mud ]; the old four numbers are read by their colour.
- **Wheels** have their own three (`wh`): muddy in about 220 m, dusty in 350 m, thrown off again on asphalt (mud 700 m, dust 1.5 km). Their pattern
  is taken in the wheel's turning frame (`uDirtWh`, four matrices, `wheelFrames()`; define `DIRT_WHEEL`, program key `|dirtw`) and blurs
  to rings from 14 to 55 rad/s (`uDirtOm`), or it would flicker. Calipers and fixed covers (on `pivot`, not `spin`) keep the body's pattern.
- **Mud is wet** when fresh (dark, shiny; `wet`), dry in 70 s of driving (`dirt.tick`).
- **Windscreen** (src/windscreen.js): `attach` takes the see-through triangles round the cabin out of the car's model into one mesh and finds
  the windscreen by place and lean, so a new car needs no data; no windscreen on f108, batmobile, roadster. `RUN` 0.5 dirty (about 450 m of grass,
  1.1 km of gravel, 7 km of asphalt, or a tree) starts the wipers: four strokes, each leaves a quarter in streaks; the corners the blades do not reach
  keep their dirt until a wash. The blades are drawn in the glass's shader and only while they move (parked ones in the models stay where they are).
  One draw call, only while there is dirt on the glass; the mesh is drawn once with a new car so its shader is not linked in the middle of a drive.
  Sound: `audio.wipe`, made in the browser. A right-hand-drive car wipes the other way round.
- The dirt's colours are set for the game's light, not the test page's (paler there).
- Check: `npx vite --port 5199`, `python3 scripts/wash/layers.py id,id OUTDIR`: every surface, a wheel at two angles and at speed, the wipers from outside and the seat.
- Not done: dirt on other players' cars; the models' own wiper arms do not move; the wipers do not run in a replay; no real GPU, phone or ear on it yet.

## The invisible crew: the hand wash's show; white foam (25 Dec 2026)
Martin: "the käsipesulad, where you just drive into the marked spot, should have something cheap but satisfying too"; of two ideas
(a foam ball and one giant bucket of water, or this) he picked the invisible crew. "The foam in the automatic wash should simply be
white, not pink, blue and yellow."

- **src/wash-hand.js**, about 8.5 s (`HAND_TIME`): a bucket lands beside the car, three sponges hop out, scrub the two flanks and the
  roof in three strokes on a beat (`STROKE`), a cloth takes the foam off from nose to tail and leaves the wax, the sponges plop back.
  The handbrake skips, but only a fresh pull (it may still be on from parking). The shine lasts as after a drive-through.
- **Frames**: the crew stands on `car.body` (its origin is at the ground, the skin of dirt.js is measured in it); the mask is in the
  root's frame (at the axles, 0.6 m up), so `scrub()` gets y + body.position.y. In the root's frame everything floated 0.6 m high.
- **dirt.js**: `scrub( p, r, foam )` clears the dirt and lays foam at one point; `foamFree` shows foam where the dirt is gone (elsewhere
  foam x what is left of the dirt); `topAt( z, x )`, `flankAt( z, y )` the skin at a point.
- **The eye** takes the corner of the car away from the building, and stands nearer where something solid is in its arc (`begin`).
- **Cost**: 5 draws, one set for the whole game, hidden but during a wash; its programs are warmed when the first hand wash is built
  (`o.warm`). Drops and noise are the drive-through's (`drops`, `noise` in wash-show.js).
- **White foam**: the shader's three colours, the curtain's and the flakes' are gone, and the hall's lamps do not tint foam. The lamps
  themselves still change colour with the stage.
- Check: `python3 scripts/wash/hand.py OUT [key]` (steps the clock, so a slow renderer shows every moment).
- Not done: glass takes no foam; no real phone, pad or GPU; the sound was not heard.

### The dirt leans with the body (26 Dec 2026)
The pattern was read in `car.root`'s frame, and the root does not roll or dive (src/bodymotion.js moves `car.body` under it), so the paint moved and the dirt
stayed. `uDirtInv` is now the body's own frame shifted by its rest position (`stick()` in src/dirt.js): the same numbers as before at rest, so the
wash mask, the box and the brushes are unchanged. Anything new that sticks to the shell reads `vDirtP` or `vDirtB`, never the root. Test: scripts/wash-test.mjs.

### The wipers reach nearly the whole windscreen; no dirt on the instruments' glass (26 Dec 2026)
- `fit()` in src/windscreen.js places both blades for each car's own glass (pivots, length, swing) by the share of it they wipe: 94..100 % on every car, small corners stay
  dirty. The old fixed fans left about half. `cover` is printed by scripts/wash/layers.py.
- Instrument covers and dash screens are see-through too and were taken for windows: below the eyes a pane counts only if it lies on the car's outside
  (`dirt.outer()`, the skin of `hullOf`). Check a new car from the seat with a dirty screen (view `c`, `a: 0.9`).
