---
paths:
  - "src/car.js"
  - "src/badges.js"
  - "src/secret.js"
  - "src/cockpit.js"
  - "src/cockpit-data.json"
  - "src/cockpit-dash.json"
  - "src/clusters.js"
  - "scripts/models/**"
  - "scripts/icons/**"
  - "scripts/cockpit/**"
  - "public/cars/**"
  - "public/models/**"
---

# Car models, unlocks, plates, cockpit

## Tallinn badges unlock cars (Dec 2026)
- src/badges.js: 25 TLN tokens (badges) open the Celica GT-Four WRC, 50 the Skyline GT-R R34, 75 the GR Yaris Rally1, 100 the
  F40 LB-Works (`UNLOCKS`, capped at the number of tokens the map has). Every other car is open from the start. The count is
  `game.found.tokens` (local `tokens2`, merged with the account), so no new server state.
- main.js: `carOpen(id)`; `selectCar` refuses a locked car. The garage can show a locked car (`gview`, `viewId()`): full model on
  the turntable, the lock box (#glock: "12 / 25 Tallinna märki", bar, how many missing) and no setup rows. OPTS.car (pause menu)
  only lists open cars. A claim shows #tlnbar (4 s, car icons public/cars/<id>.webp at their thresholds); a newly opened car (badges or
  XP) gets the #unlock notice once (`unlocksShown` in the store; also for badges found earlier or on another device).
- The unlock notice (Dec 2026, Martin: a card in the middle of the screen during a race hid the road and its button did not work on
  the pad): a small row at the top (`showUnlock`, `hudSlot()`: under the race timer, else the top edge; ui.css `#unlock`), never
  a card over the road and never a pause. Free roam: 8 s with "Proovi kohe" (pad D-pad down drawn as a D-pad glyph, Enter, a tap;
  pad A is the handbrake) that swaps the car where you are. In a race (`game.run`): 5 s, text only, once (`ulTold`), no swap; the
  offer with the button comes when the run is over. It waits for the badge bar / level-up (`ulWait`). In a race the level-up is a
  slim row under the timer (`#lvlup.mini`) and the badge bar moves under the timer too. Keep new in-drive notices in that row.
- Minimap: unfound badges within 300 m (`mini.tokens`). Big map: badges still to find per district (`DISTRICTS`, nearest centre).
- The badge cars (not the Skyline since 25 Dec 2026) are `fixed` in car.js DEFS: livery and wheels exactly as the model came, so the garage hides colour, rims and
  plate for them (#v-garage.fixed, body.carfixed for the pause menu) and they carry no Estonian plate.
- Models: scripts/models/build-cars.mjs (raw files are Martin's Downloads: tr-celica_wrc.glb, tr-r34_brian.glb, tr-gryaris_wrc.glb,
  tr-f40_lbworks.glb). New options there: `wheelMat` (wheel parts by material), `wheel( label, material )`, `drop` as a function,
  `dedupTris` (the Celica stores every panel twice, facing in and out: z-fighting noise), `err` (simplify error), `pbr` (these
  exports are all metalness ~1 and went black under the sky reflection: only real metal stays metal).
  Lamps (LAMPS / REV) and tailpipes (DEFS exhaust) were read off rear views with a 10 cm grid. Car icons: 3/4 render, cropped, webp.
- Interiors: the 22B and Evo keep their cabins now (only needles, LEDs and mirror glass are dropped), the Sierra its seats; the BMW
  E30 and Porsche 930 models have no seats, so car.js adds period sports seats (`SEATS`, body frame, they drop with the shell).
- Sounds: F40 from Freesound V8 recordings, R34 from the Wikimedia Commons R34 recording, the Celica from Commons recordings of
  Toyota's own ST185 (1992) and ST205 (1995) WRC cars, the Rally1 from Commons videos of the GR Yaris Rally1 testing before WRC
  Croatia 2024 (plus a Freesound rally car interior for the low revs). upload.wikimedia.org and the Commons API do not answer this
  container: search and download on Martin's PC (device shell, ffmpeg there turns a webm into opus), stage the files and put them
  in .cache/audio under the record's key, then run do_car with that record (as in the Dec 2026 session).
- Real recordings from Commons since Dec 2026 also for the F40 (Ferrari F40), 300ZX (stock 300ZX + one with a modified exhaust) and
  Sierra (Sierra RS Cosworth + Sierra, CONF 3; it used to borrow the Subaru). Commons has nothing for the 930: the Porsche keeps its
  Freesound 911 recordings; the Evo already used the Commons Evo VI recording. 22B, Volvo and E30 are Martin's own clips.
- Stage recordings have no idle and a lot of noise: engine.py takes the lowest steady stretch as idle when there is none, and
  `engine.CONF` (pitch confidence, default 5) was 3.5 for the Celica's short passbys.

## Car models: what went wrong on 4 Dec and how they are built now (5 Dec 2026)
- Check every new or rebuilt car in pictures before it ships, from four sides, next to the source file: creased panels,
  missing or pale tyres, wrong paint and colourless lamp glass all got through on the XP cars because nobody looked.
- build-cars.mjs `budget()`: the triangle budget is paid by the cabin, engine, underbody and tyres. The skin (paint, glass,
  lamps, chrome, grilles, badges, rims: `SKIN_RE`, per car `skin` / `hard`) is thinned only by 0.5 .. 1.5 mm a metre, with
  normals and texture coordinates in the error, and skin parts under 6 000 triangles are left whole. One even ratio over
  the whole file (the old way) creased doors and wings and crumpled lamps and badges.
- Lamp lenses: a red or amber glass material keeps its colour and is nearly opaque. All transmission glass used to become
  the windows' grey tint, so tail lamps and indicators looked like empty glass (M3 E36, Quattro, Celica, Supra).
- A mirrored part (negative scale in the source) has its triangles turned round after the bake, or its outside is culled
  (the RS2's right-hand tyres showed the pale rim barrel instead of rubber).
- Per car: Supra Renaissance Red with real paint values and silver alloys (its paint came pink and all metal, its rims with
  a black texture); RS2 Nogaro Blue, fuel flap painted, dark tyres, arch liners kept on the body; Delta dark tyres; Celica
  red and amber lamp covers.
- Volvo 850: `node scripts/models/volvo-lamps.mjs` (third pass, after build-cars and fix-cars) gives the tail lamps their
  plastic colours as on the real estate: amber indicator on top of the pillar, red brake and tail lamp, clear reversing
  lamp, red tail / fog lamp. The cover glass behind z = -2 is its own, almost clear material.
- Icons public/cars/<id>.webp (355 x 198, transparent) are re-rendered when a model changes its look.
- Celica wheels and Delta cabin (10 Dec 2026, Martin: Celica rims ugly; Delta's cabin, exhaust etc all white). build-cars.mjs
  `skinWheels` (material regex): those wheel parts are skin in `budget()`, so the Celica's OZ rims (material_16, dgray) are no
  longer thinned with the cabin into crumpled spokes; its brake discs stay in the wheels (the 64k calipers still go). Delta:
  'interior' (40 % grey, read white at noon) is dark charcoal, 'chrome' (tailpipe, nuts) dark steel. The published delta.glb
  was patched in place with scripts/models/delta-cabin.mjs (a fresh build also needs the livery steps). LODs and icons redone.
- Raw files: Martin's Downloads (tr-*.glb, ts_*.glb, porsche930.glb, sierra.glb); copy them to scripts/models/raw under the
  names in CARS (`src`). `CARS=id,id node build-cars.mjs` in scripts/models writes out/<id>.glb: copy to public/models.

## XP cars (Dec 2026)
- Ten cars open with XP levels (badges.js XP_UNLOCKS): golf2 5, m3e36 8, evo190 11, rs2 14, m5e39 17, supra 20, delta 23, quattro 25,
  pikes 27, fiesta 30. Their models load on demand (car.js LAZY_CARS, carModel( id )): makeCar / makeShowCar / the ghost show the
  procedural stand-in (car.js `stand`) and swap in the model when it arrives. Icons public/cars/<id>.webp (3/4 render).
- build-cars.mjs: `wheelVol` (tyre material regex or ( label, material ) => bool) finds the four tyres and moves every triangle
  wholly inside one tyre's cylinder into that wheel (rims, discs, nuts), whatever the export calls them; `wheelKeep` keeps
  calipers on the body. `rot` turns Z-up exports (Delta). `renormal` drops faceted normals so the 1.5 M-triangle Delta and
  Quattro can simplify. Supra: the two people in the cabin are dropped (Object_62/222, Material.011, Dookgt, Material.008).
- Fixed liveries (no repaint): evo190, delta, quattro, pikes. The Fiesta export has no textures: colour 0 is Tänak's 2017 M-Sport livery
  (white with blue facets) drawn in the paint shader from the body-frame position (car.js `LIVERY_GLSL`, DEFS `livery`); other colours repaint.
- Estonian plates on golf2, m3e36, rs2, m5e39, supra, fiesta (PLATES), read off orthographic end views with a 5 cm grid and
  ray-cast depth (.cache/view/plates.html). The fixed-livery cars carry none, like the badge cars.
- Sounds: golf2, m3e36, m5e39 from Freesound; delta, pikes, fiesta share rally recordings (278188 is CC BY-NC); evo190 from a
  Commons 190E recording (a plain 190E, no 2.5-16 on Commons), quattro from two Commons Quattro S1 recordings (1985 car, Gorjanci
  hill climb 2014). supra borrows the m3e36 (the only Commons A80 clip revs to ~2 000 rpm and builds no loops), rs2 the touring
  (Volvo turbo five; Commons has no RS2). Feed staged Commons files to do_car by serving them from .cache/audio under the record key.
- Car data tuned earlier: rs2 mass 1510, delta 1360 (road car weight), m5e39 power 2.0, supra 1.75.

## The Hemi 'Cuda (9 Dec 2026; replaced the crosskart)
- Martin, 9 Dec 2026: the crosskart is out of the game, a 1971 Plymouth Hemi 'Cuda in its place (same slot: EARLY level 6 for new
  players, open for legacy players). The crosskart's model, build script and icon are deleted; old saves holding `crosskart`
  fall back like any unknown car id.
- `cuda` (CAR_SPECS): 426 Hemi, 425 hp gross at 5000, 664 Nm at 4000, redline 6000; A833 four-speed 2.44 / 1.77 / 1.34 / 1.00,
  Dana 60 on 3.54, 1720 kg, ~57 % on the nose, grip 0.88 (bias-ply F60-15). Name uses a typographic apostrophe (’Cuda):
  find_sounds.py reads names in single quotes.
- Model: raw/tr-cuda71.glb (Sketchfab "Plymouth Hemi Cuda 1971 | www.vecarz.com", Martin's Downloads). build-cars.mjs `paintKey`:
  the flat orange paint atlas turns white so the game tints it, the black rear-quarter stripe stays black. Colours: Vitamin C,
  Plum Crazy, Lemon Twist, Sassy Grass, B5 Blue, black. Model's own `cuda plate kept (no PLATES entry: no Estonian plate).
  Lamps from the lamp sheet: red outer lamps, clear reversing lamps inboard; two exhaust outlets in the rear valance (±0.36, 0.505).
- Wheelie (`spec.wheelie`, drive.js): full throttle in gear 1 or 2, rear wheels down, clutch in, no handbrake, under 95 km/h:
  a PD on body pitch (aim 0.13 rad x wheelie x ramp) plus the front axle's weight as feed-forward lifts the nose; it fades
  with speed and with traction control (`k.tcK`), drops at every shift, never pushes the nose down. Measured: ~8 deg, front
  wheels up ~1.9 s from a standstill. Any car can get it with `wheelie: 1`.
- Engine voice `cuda`: layout `v8chrysler` (1-8-4-3-6-5-7-2, odd cylinders left bank: L R R L R L L R per pipe), long lope at
  idle (solid-lifter cam), big intake roar (two four-barrels), long twin pipes, low bangs. Recorded fallback loops: Freesound
  muscle-car / V8 recordings (no free recording of a 426 Hemi exists; Commons has none).

## Plates, brake / reversing lamps, wheels in the arches (9 Dec 2026)
- Martin: on many cars the wheels showed through the arches and the body, brake lamps and reversing lamps were in the wrong place.
- Check sheets: `node scripts/models/settle.mjs > settle.json` (each car settled on flat ground: centre of mass height, wheel lengths,
  wheel centres in the body frame), `npx vite --port 5199`, then `python3 scripts/icons/carcheck.py settle.json out [id ...]`:
  six views per car with the wheels where the suspension holds them. `OPT="{sheet:'lamps',grid:1}"`: straight rear views with
  the lamps off, the brake lamps on, the reversing lamps on, and the front, with a 10 cm grid in the body frame (the views must be
  exactly level: a 0.02 tilt moved the grid 4.5 cm on the bumpers). `OPT="{up:0.18}"`: wheels pushed 18 cm up (lowest ride
  height + a kerb), as the game clamps them. `MEASURE=1` writes arch distances.
- Wheels: the suspension lifts a wheel up to ~10 cm over a kerb and the ride height setting ("Väga madal") another 8 cm, while
  most models have 0..5 cm between the tyre and the arch at the hub. car.js `archRoom` (rays from the hub over the arch at the
  tyre's outer face, a quarter in and the middle; hits inside the tyre are calipers) gives `car.wheelTop[ i ]`, the highest the
  wheel's centre may be drawn (main.js clamps the pivot there); `car.lowRoom` caps how far the ride height comes down in the game
  (wheels stand ~0.265 up in the body frame at rest) and `car.showRoom` how far the shell drops over the wheels in the garage.
  Cached per car id (`ROOM`); parked cars (`still`) skip it.
- Lamps: `LAMPS` (brake: the red section only, never the amber indicator) and `REV` (the clear lens of the reversing lamp) are
  read off the lamp sheets for every car; the old rule (reversing lamp = inner end of the brake box) lit the boot lid or the
  bumper on most cars. 22B: brake upper red band, reversing lower inner; 850: the clear band between the red ones; E30, Sierra,
  930, E36, M5, 190E, Supra, Celica: the clear section / ring; R34 and F40 in the bumper.
- Plates: `PLATES` is [ y, z, x, tilt ] (`placePlate`); z and tilt come from carcheck.html `plates( id )` (rays at the plate's
  edges and corners: on the panel, never with a corner inside it). The 22B's rear plate is in the bumper recess, the 930's in
  the bumper recesses front and rear, the Evo's front pad moved in off the fog lamp. Run plates() again after moving a plate.

## Secret cars: the Batmobile (11 Dec 2026)
- Martin: add the 1989 Batmobile, "only secret, hidden on the map", standing under its armour as in the film; driving up to it
  the armour goes and the player jumps in. The model is WBUCAROLOPEZ's "Michael Keaton/1989/Batmobile" (CC BY, a print model: one
  black material, 1.2 M triangles, real metres; raw/tr-batmobile89k.glb from his Downloads). The first one (mderksen) Martin
  called ugly; the one he wanted with the armour (DroneB "Batmobile 1989 Print") is a paid store model, not downloadable.
- `python3 scripts/models/batmobile-prep.py raw/tr-batmobile89k.glb raw/tr-batmobile89k-prep.glb` splits it into the body
  ('paint') and the four tyre shells ('tyre', found by size at the hubs); build-cars.mjs `batmobile` (wheelVol on 'tyre', `rot`
  nose to +Z, `renormal`). Wheelbase 3.885 m, 6.45 m long, tyres 0.43 m. The panels stay a little faceted: that is the source.
- Spec: Chevy 350 small-block, three-speed automatic, 1 800 kg, grip 0.95; engine voice `batmobile` (v8chrysler layout: GM's
  1-8-4-3-6-5-7-2 with odd cylinders left is the same pattern); the recorded fallback borrows the 'Cuda's loops (`like` in
  cars.json / masters/engines.json, copied into public/audio/audio.json by hand: pack.py does the same).
- drive-test: the handbrake-turn slide bar comes down with the wheelbase beyond 2.9 m, the rest height check allows bigger
  wheels (r over 0.36); flip-test starts the nose-down case clear of the ground for long cars.
- src/secret.js `Secrets`: SPOTS (id, x, z, y, yaw, armour). The Batmobile stands in the back of Mustika's underground car park
  (x -3243, z 2947, the floor from malls-data.json), nose to the ramp, between two column rows. No pillar, no map mark, no hint.
  Within 160 m and 9 m of its level it is put up as a still car, under the armour (`buildArmour`: 9 rows of faceted plates
  over it, each row two halves, plus a nose wedge and a tail plate; built in code, no model) until found. Within 8.5 m on its
  level, outside a race: the armour opens (`openArmour`, 1.9 s: halves swing out about their feet row by row from the nose,
  then sink into the floor; air hiss + two metal clangs), then `onFind`: store `secret1`, POST /api/found `more.secret`
  (kind 'secret', index in SPOTS), event `secret`, and main.js swaps the player's car for the Batmobile where it stood
  (`selectCar` + `vehicle.place( x, z, yaw, yRef )`; no unlock notice). Once found it stands there without armour.
  badges.js `SECRET_CARS` / `isHidden`: until found the car is not open and not in the garage grid or its count.
- vehicle.place takes a `yRef` now; selectCar keeps the car on its level (it used to put a car in an underground car park or
  on a deck onto the street above when the car was changed there).
- `__game.secrets` for tests (update( dt, x, y, z, driving, free ) by hand finds it).
- Ride height (Martin, 13 Dec 2026: "it stands far too high"): its 0.43 m tyres put the physics body 0.14 m over the model's
  own ride (the centre of mass rests at 0.05 + spring + r, the models are drawn for 0.56). car.js DEFS `sit` 0.14: the driven
  car's shell is drawn that much lower and the wheel pivots that much higher (main.js, carcheck.html the same); parked and
  garage cars stand at their hubs as before. Any other car with big tyres can take a `sit`.
- Sound (Martin, 13 Dec 2026): his YouTube clip "Pure Batmobile 1989 sound" (youtube.com/shorts/_msPuI7e2ho, Downloads/
  tr-batmobile-sound.wav, fetched with yt-dlp in the device shell). `python3 scripts/audio/batmobile-clip.py <wav>` cuts it into
  public/audio/engine-batmobile.mp3 + audio.json engines.batmobile with `clip: true` (rerun it after pack.py rewrites
  audio.json): loops at the turbine whine's pitch (f = whine Hz / 60) for the recorded-engine player, and `bangs`, the nine
  backfire takes. A clip car always plays its recording (audio `clipOn`: recOn true, synthOn false, the engines' low-pass opened
  to 16 kHz), and every physics pop plays a bang (audio.pop: one every 0.32 s at most, a big flame out of the tail's nozzle).
  spec `popRpm` 2300: it backfires on every lift from 2 300 rpm. The engine voice entry stays (npm test) but does not play for it.

## Cockpit view (11 Dec 2026)
- Martin: a camera at the driver's eyes, the car's own steering wheel turning (as many turns lock to lock as the real car), the
  driver's hands on it, gear changes with the hand, feet on the pedals, live dials, the HUD stays, sound from inside, no mirrors
  for now, not on phones. Scope: project doc `claude/salongivaade-skoop.md`. CAMS index 6 'Salong' (`cockpit: true`), after
  Kapott in CAM_ORDER (left out on touch). Seaded / pause: 'Salongi vaateväli' (`S.cfov`, store `cfov`, default 62 deg vertical).
- src/cockpit-data.json (`python3 scripts/cockpit/build-data.py`, after `node scripts/cockpit/dump.mjs public/models/<id>.glb
  .cache/cockpit/dump/<id>.json` for each car): per car the wheel's centre `c`, axis `n` (towards the driver), rim radius `R`,
  the slab along the axis its parts lie in, lock-to-lock `turns`, `own` (false: the model has no wheel, ours is drawn: Celica,
  Quattro). Found by shape (scripts/cockpit/rimcomp.py: a welded piece of the cabin that is a flat ring 30..44 cm across, circle
  fitted to its outer vertices); HAND entries where that misses (r34) or picks the engine (gryaris). Run it again after a car
  model is rebuilt, and add every new car (TURNS) or it gets no cockpit view (the camera falls back to the bonnet view).
- car.js `carModel` calls cockpit.js `splitWheel` once per model, before anything builds a bounds tree on it: the triangles wholly
  inside the wheel's cylinder get their own index (shared attributes); `buildCar` hangs them on `car.steer.pivot` (in the plates
  list, so the garage drop takes it along). main.js `updateCockpit` turns it every frame in every view: front wheel angle / lock.
- The eye: wheel centre + 0.31 up, 0.56 back (`EYE` corrections per car). The camera rides the shell (bodymotion), the head turns
  into the corner by itself (`cp.look`: steer angle and yaw rate, up to 0.35 rad) plus the right stick / mouse (orbit). near 0.06
  in this view only.
- The driver: Sketchfab "Race Car Driver - Low Poly" (tomkart), Martin's Downloads tr-driver.glb ->
  `node scripts/cockpit/build-driver.mjs <raw> public/models/driver.glb` (pieces baked to metres, grouped by segment, joints in
  the extras, webp 512). It is an A-pose figure of separate pieces: cockpit.js `Driver` skins it onto 15 bones (the sleeve is one
  piece from shoulder to cuff and bends at 53 %), poses it every frame: torso reclined 17 deg with the eye on the car's eye
  point, two-bone reach for arms (hands at a quarter to three, following the wheel 1 rad either way, then the rim slides through
  them) and legs (feet on the pedals, pressing with throttle / brake, the left one on the clutch while shifting). A gear change
  sends the hand nearer the middle to the lever (`knob` estimate: 0.34 m towards the middle, 0.3 down, 0.16 back from the wheel)
  for 0.4 s; the model's own lever does not move. Head and HANS hidden in this view; nothing casts into the kept shadow map.
- Dials: `Gauges` draws a rev counter and speedometer (canvas, 30 Hz, only when a value changed) on a plane laid on the dash
  where a ray from the eye past the top of the wheel hits it.
- Sound: audio.setCabin (a low-pass at 2.4 kHz and 0.82 on the car bus, the ambience at 1.4 kHz) and audio.clunk at each gear change.
- Pictures without the game: `npx vite --port 5199`, `python3 scripts/cockpit/pose.py id,id /tmp/p_ '{"views":[{"a":0},{"a":1.2},{"a":0,"shift":1},{"side":1}]}'`
  (eye view straight / turned / shifting, side cut-away). Gotcha: THREE.Raycaster keeps the vectors it is given; pass clones.

- Volvo windscreen smudge (14 Dec 2026, Martin: "a dark patch on the windscreen from inside"): the 850's glass mesh holds a
  stray upright pane (28 triangles, 25 cm wide, about 50 cm ahead of the eye over the cluster). car.js `dropPane` removes it
  from the glass index when the model is built. Found by casting rays from the eye: a second glass hit facing the driver.

## Estonian rally cars: Virves' Fabia, Tänak's i20 (13 Dec 2026)
- Martin, 13 Dec 2026: add the vecarz "Skoda Fabia RS WRC" in Robert Virves' 2026 livery and the vecarz "Hyundai i20 Wrc" in Ott
  Tänak's livery (he sent a photo of the 2025 car, #8, Estonian flag on the roof). Both files say CC BY 4.0. The third car he
  asked for, vecarz "Peugeot 206 WRC", is not downloadable on Sketchfab and its page says no commercial use: not added.
- `fabia` (XP level 19) and `i20` (XP level 29), both `fixed` (no repaint, no plate), LAZY_CARS. Levels are Claude's pick.
- Raw files: Martin's Downloads\tallinn-racing-cars (fabia-rs.glb, i20-wrc.glb) -> scripts/models/raw/tr-fabia_rs.glb, tr-i20_wrc.glb.
- **Liveries are painted from where a texel is on the car**, not drawn in the atlas by hand: scripts/models/livery/uvmap.py bakes
  a position and normal map of the paint material in texture space, paint-fabia.py / paint-i20.py colour it with plain
  geometry (bars, sweeps, the flag, the numbers as projected text; liverykit.py) at 2048 and write raw/tr-*-livery.glb, which
  build-cars.mjs reads. `python3 -I livery/paint-i20.py raw/tr-i20_wrc.glb raw/tr-i20_wrc-livery.glb`, then `CARS=i20 node build-cars.mjs`.
  A new livery for either car is a new paint function.
- Sponsor marks: none, by the rule of 7 Dec (only the start number). Fabia: 21, his number on the 2026 Safari. The i20's tyre
  maker lettering is inpainted off the wheel atlas; the maker's own name on the i20's wing stays.
- Fabia: the file's nose is at -z (`rot` in CARS turns it; without it the car drove backwards and the lamp sheet showed the
  grille). Its body is the 2018 Fabia R5, about 10 % under scale with the axles 15 cm too close: `wheelbase: 2.47` gives the
  real 4.0 x 1.82 m. Rims white in the file, black on his car (`matFix`). Old-livery texels are found by colour per triangle;
  a few specks of the old black lettering are left by the headlamps and under the rear plate.
- i20: came in the 2023 Croatia tribute livery of car 11. Everything in the lower 57 % of the paint atlas is body shell and is
  repainted; the black shapes on the bonnet are the carbon vents (another material), not paint faults.
- Lamps / exhaust read off the lamp sheets: fabia brake [ 0.62, 0.76 ], reversing the clear lens inboard, one pipe in the
  middle at 0.25; i20 the red blades at 0.84, one pipe in the middle at 0.27.
- cockpit-data.json: only the two new entries were added by hand from build-data.py's output (i20 needs `pick` in HAND: the
  engine's pulleys outscore the wheel). Running build-data.py over all cars today changes every car's `slab`: do not commit that.
- Sounds: engine voices `fabia` / `i20` are their own. Recorded loops (13 Dec 2026, Martin: "find the right sounds"): Commons has
  no Fabia RS Rally2 and no i20 N Rally1. fabia = Commons "Skoda Fabia R5 Jyväskylän Talviralli 2023 Kuohu" (the same 1.6 turbo
  family); i20 = two Commons clips of the Hyundai i20 Coupe WRC at Monte-Carlo 2019 (Loeb at the hairpin, Neuville). They hold
  only 3 900 rpm and up on the throttle: idle, low revs and overrun are filled from Freesound 193679 (rally car interior, as
  on the GR Yaris), so those loops are the same on both cars. The 2022 Rally Poland videos (Marczyk, Lubiak: Fabia Rally2 evo;
  Kristensson: i20 N Rally2) are wind and crowd, the pitch tracker locks onto 25..35 Hz rumble: not used.
- `"fill"` in cars.json (keys of filler recordings) -> engine.build( recs, cyl, fill ): a car's own recordings win every loop
  they can make, the filler only fills the rest. Without it the 200 s filler won every loop and both cars came out identical.
- scripts/audio/use_recordings.py <car> <records.json>: builds a car from recordings picked by hand (files put in .cache/audio
  under the record key first). Commons and cdn.freesound.org do not answer the container (403): download on Martin's PC
  (device shell; Freesound's preview address is on the sound's page, ..._<user id>-hq.mp3), ffmpeg there to .opus, stage.
- Not checked: the real garage and a drive in the game (the map is not in the container), a real pad, a phone.

## Marko Asmer's F1 car: BMW Sauber F1.08 (13 Dec 2026)
- Martin, 13 Dec 2026: a BMW Sauber F1 car "in Marko Asmer's livery". The model he first picked (ctdp "BMW-Sauber F1.07 (2007)")
  is not downloadable; he chose Tyler_Dave's "2008 BMW Sauber F1.08" (CC BY 4.0, written in the file) and agreed to "the 2008
  BMW Sauber colours and Asmer's helmet" (Asmer was the team's second test driver in 2008; a test car wore the team's livery).
- `f108` (XP level 28, Claude's pick), `fixed`, LAZY_CARS. Raw file: Martin's Downloads\tallinn-racing-cars\bmw-sauber-f108.glb
  (fetched there with the Sketchfab MCP) -> scripts/models/raw/tr-f108.glb.
- Livery: `python3 -I livery/paint-f108.py raw/tr-f108.glb raw/tr-f108-livery.glb`, then `CARS=f108 node build-cars.mjs`. The
  model came as Heidfeld's race car (number 3) with every sponsor on it: the marks are boxes per atlas (side_left / side_right
  share them, front_nose, the steering wheel), inpainted from the paint around them (d dark on light, l light on dark, a the
  whole box, f flat fill); "N. Heidfeld" became "M. Asmer" with the Estonian flag (that island is drawn upside down), the race
  number went, the tyre maker's lettering went (the tyres' pictures and normal maps are dropped altogether: plain rubber).
  BMW's own marks stay (roundels, "BMW Power"). To check a change: KEEP=1 keeps the pictures.
- build-cars.mjs: `splitWheels` cuts the merged wheel meshes by corner; `renormalMat` (new) drops the normals of the tyres
  only so their 133 000 unwelded triangles can weld and thin (the body is low-poly and keeps its normals); tyres and rims
  count as skin (`skinWheels`) or they came out lumpy. 83 000 triangles, 3.2 MB.
- car.js DEFS: `open` (open wheels: no arch liners, they stood as black slabs over the tyres), `noRev` (no reversing lamp),
  `sit` 0.055; LAMPS is the rain light in the middle of the tail; exhausts on top of the engine cover's end (0.25, 0.47).
- The driver: the model has none. car.js `HELM`: a helmet at the eye point with shoulders under it, built in code, on
  `body.userData.helmet`; main.js hides it in the cockpit view (the posed driver figure sits there). The design is drawn on
  the sphere's map (a = degrees from the front, t = top to bottom) after the seven photographs Martin sent the same evening of
  Asmer's 2008 helmet: silver crown, black-edged orange blades sweeping forward from an orange back, roundel on the forehead,
  white strip over a mirrored visor, a blue panel behind the visor, an orange band down behind the ear, white chin. No
  sponsor marks. Close-ups: scripts/icons/icons.html `look( id, [ x, y, z ], dist, dirs )` (y is the body frame's y - 0.56).
- Cockpit dials (Martin, same evening: "no analogue speedometer and rev counter, use the digital bar on the wheel"):
  cockpit-data.json `digi` { c, w, h } (build-data.py HAND carries it). cockpit.js `Gauges.place` then puts a small canvas
  panel on the wheel's display, in the wheel's own group (`steer.inner`) so it turns with the wheel: fifteen shift lights
  (from 62 % of the redline), km/h left, the gear in the middle, revs in thousands right. Any car can take a `digi`.
- cockpit-data.json: a HAND entry (the wheel is a yoke on the centre line; c.x is 0.0001 so the driver has a side), 1 turn
  lock to lock.
- Spec: 605 kg, 2.4 V8 to 19 000 rpm, about 750 hp, seven gears, rear drive. New spec keys in drive.js: `engineI` (0.04: with
  the road cars' 0.15 on this gearing the engine's inertia weighed as much as the car, 100-0 took 48 m) and `calm` (0.4: the
  wheelspin allowed with the steering let go; its engine out-pulls its tyres up to 300 km/h, and with the throttle held flat
  a slide never ended). The game has no downforce: `grip` 1.3 stands in for it. 0-100 in 2.9 s, 305 km/h.
- Sound, second pass (Martin after driving the first: "like one loop"; he sent clip c S7a6ymTlGsk, the real cars idling and
  revving, and clip d -AXrOyGEsxE, on board at speed, "get the gear change exactly: how the clutch works, how the revs
  step"). What was wrong: the first cutter's idle loop was an 8 000 rpm stretch and the game spread the loops over
  850..18 500 rpm on the road engines' power curve, so through a gear the pitch moved a seventh of what it should.
  - `python3 scripts/audio/f108-clip.py c.wav d.wav a.wav b.wav` (Downloads\tallinn-racing-audio\f108-a..d.opus, to 32 kHz
    wav with ffmpeg first). Every loop carries its true pitch F = rpm / 30 (the line at twice crank speed): 133 Hz at the
    4 000 rpm pit-lane idle, 629 Hz at 18 900. 19 on-throttle loops 9 % apart (d from 5 600 rpm up, c below), 18 off-throttle,
    the idle from c. A stretch whose line at half the label is the stronger one is thrown out (octave errors).
  - audio.json / engines.json `perRpm` (pack.py carries it): main.js pitches such a recording by the real revs.
  - Measured on d (93 upshifts): changes at 18 500 rpm, the revs step down by about a tenth in 26 ms, the level dips 1 dB: no
    gap. New spec keys (drive.js): `idle` 4000, `shiftT` 0.025 (the ignition is cut and the revs go straight to old revs x the
    step between the ratios), `clutchT`, `shiftGap`, `down` [ 12000, 0 ] (the automatic changes down below 12 000), `bite` 6500
    (the clutch slips at about 10 300 rpm off the line; with the road cars' bite point the light engine hunted 4 000..6 500
    four times a second). Weight 45 % front (axle [ 1.72, - 1.41 ]) for the handbrake check; `calm` 0.3.
  - Checked by rendering a simulated drive through the game's mixer in Python (idle, start, seven gears, braking): the
    spectrogram shows the same sawtooth and downshift steps as clip d. Nobody has heard it.
- Third pass (Martin, 14 Dec 2026, "already quite good"): no hand to a lever in the cockpit (cockpit-data `paddle`: paddles on
  the wheel, no clutch foot); no flames and no afterfire (spec `popRpm` 1e9: the pops read as "wind on a microphone"); the
  off-throttle loops are now the on-throttle ones low-passed at 2.6 kHz and 2 dB down (the falling-rev stretches of the
  on-board film were full of wind); body movement a tenth (spec `bodyK`, bodymotion.js); the gear change played up
  (main.js audio.shift for a `perRpm` clip car: a 30 ms hole in the engine's own gain `engG`, the power back 1.4 x, the
  `shift` clack at 0.75 and 1.5 x speed; changing down a 1.5 x blip). The change itself is still 25 ms.
- The driver, second pass (Martin, 14 Dec 2026: "put this driver in the car", the tomkart figure the cockpit view already
  uses, "in Asmer's racing suit and helmet design"). cockpit.js `SUITS.f108.seen` / `driverSeen( id )`: main.js updateCockpit
  now poses the figure in the player's car in every view, head on outside the cockpit view. `helmetMap( id )` (moved here
  from car.js) is laid on the figure's helmet shell by direction from its middle (its own UVs are not used; triangles across
  the back seam take u past 1, the map repeats); the visor mirrored, the peak white, the HANS dark; the torso and upper arms
  get a v by height for the chest band (`suitBand`). `EYE.f108` [ 0, -0.1, -0.04 ]: he lies low, which also lowers the
  cockpit camera. car.js HELM (the drawn helmet and body) is only the stand-in: garage, ghosts, until driver.glb is in.
  Pictures: scripts/cockpit/pose.py views `{"out":[dx,dy,dz]}` (camera offset from the eye, head shown).
- How he sits (Martin, 14 Dec 2026: "he sits too high, look how a real F1 driver sits"): cockpit.js `SEAT.f108`, read in
  `Driver.pose` (set by setSuit): back 0.9 rad from upright (road cars 0.3), head held upright by itself (0.12), heels 10 cm
  above the hips and further forward, knees up under the scuttle. `EYE.f108` now [ 0, -0.17, -0.04 ]: from the side only the
  top half of the helmet stands over the cockpit's rim, shoulders inside; the cockpit camera looks just over the wheel.
  Other cars use `SEAT0` (unchanged numbers). car.js HELM stand-in lowered with it (y 0.63).
- Front wheels (Martin: "they look put on backwards, no spokes, brake parts go round inside"): the model's front wheels
  wear the 2008 car's static wheel covers, modelled in the suspension mesh, and the calipers were in the wheel meshes.
  build-cars.mjs `frontFromRear` (front wheels = the open rear wheels narrowed), `wheelClear` (body triangles inside a
  front wheel go: the covers), `partDrop` / `partStay` (front calipers go, rear ones stay on the body).
- The driver's body (Martin: "add the body in Asmer's overalls"): car.js HELM builds shoulders, a chest with the dark blue
  band edged red, arms to the wheel and white gloves; cockpit.js `SUITS` / `Driver.setSuit( id )` puts the posed figure of
  the cockpit view in white overalls and gloves for this car.
- Not checked: the real garage and a drive in the game (the map is not in the container), the sound by ear, a pad, a phone.

## Every car's own instrument cluster, the seat (14 Dec 2026)
- Martin, 13 Dec 2026 (night): "every car needs its own cluster in the cockpit view; the analogue speedometer and rev counter sit
  in random places and break the car; look up what each car's dashboard looks like and build it. And keys to move the seat
  forward / back / up / down: keyboard keys, the number pad, not pad buttons."
- src/clusters.js `CLUSTERS[ id ]`: one cluster per car, drawn on a canvas after photographs of the real instruments (looked up
  as picture searches in the app's browser: layout, which dial is where, scales, face and needle colours). Analogue ones are a
  list of dials (`face` draws the static part once, `hand` the needles at 30 Hz when a value changed); the rally cars
  (gryaris, fiesta, fabia, i20) are screens drawn whole (`screen`: shift lights from 60 % of the redline, gear, speed, revs).
  What is where: 22B white faces, rev counter in the middle; 850 fuel + boost + water in one dial, speedometer in the middle;
  E30 M3 / E36 M3 / E39 M5 four dials with the oil thermometer in the rev counter (red needles, M mark; rings on the two later
  ones); Sierra boost gauge in the rev counter's corner; 930 five dials, boost in the rev counter's foot; Evo TME red on black,
  rev counter left; Z32 and R34 four dials (R34 in a brushed plate, front torque gauge); ST185 rev counter left; F40 360 km/h
  and 10 000 rpm with water and boost below; Golf speedometer left, lamps and MFA between; 190E combination dial left, clock
  in the rev counter; RS2 white faces; Supra (left-hand drive) rev counter in the middle, 300 km/h right; Delta yellow on black;
  Quattro and 205 T16 works gauges (rev counter + boost); 'Cuda Rallye dash in mph (150 mph, 8 000 rpm, four small gauges,
  clock). JDM cars read to 180 km/h as the real ones do. Clocks show the real time. Live values: rpm, km/h, gear, throttle,
  `vehicle.boost`, `game.tank`; water and oil stand still.
- Where it lies: src/cockpit-dash.json per car { c centre, x right, u up (body frame, as the driver sees it), w, h metres,
  pod }. cockpit.js `Gauges.place( id, ... )` lays a plane there (unlit, clear outside the dials unless the cluster has a
  `bg` plate; a plate grows to the opening's height `h`). `pod`: the model has no binnacle (Sierra, 930, the Fabia's screen
  on the dash top): a dark housing with a hood is built behind the panel. The F1 car keeps its `digi` bar on the wheel; a
  car in neither file gets the old plain pair of dials (the fallback, nothing uses it now).
- Finding a panel: `npx vite --port 5199`, `python3 scripts/cockpit/probe.py shot <ids> /tmp/out_ '{"fov":34}'` (close-up
  from the eye without the wheel, 100 px grid), put the binnacle's pixel rectangle into scripts/cockpit/dash-rects.json
  ( `r`; `mode` "fit" = the plane through the surface at the rectangle's corners, default = facing along the wheel's axis
  through the surface at `at`; `d` metres from the eye where there is no surface; `off` metres towards the driver; `pod` ),
  `python3 scripts/cockpit/build-dash.py [ids]` writes cockpit-dash.json and prints how many of 35 sample points the car
  covers from the eye per 5 mm of `off` (pick the knee, not zero: the column always covers a few). Then
  `probe.py shot ... '{"fov":34,"gauges":1,"nogrid":1}'` and pose.py to look. `probe.html` `faces()` draws every cluster flat.
  Gotchas: a hit at the rectangle's middle can go through a hole in the model's own face plate (22B: use "fit"); the 205's
  eye is inside its seat shell (hits nearer than 12 cm are skipped); the Supra's own white discs bulge 5 cm.
- **A new car needs a `CLUSTERS` entry and a cockpit-dash.json entry** (after its cockpit-data.json entry), or it shows the
  fallback dials.
- The seat: controls.js group 'seat' (`seatF` / `seatB` Numpad 8 / 2 or Home / End, `seatU` / `seatD` Numpad 9 / 3 or
  PgUp / PgDn, `seat0` Numpad 5), rebindable on the controls page like the rest, no pad button. main.js `seatMove`
  (0.14 m/s while held, in the cockpit view only), limits +-0.10 m up / down, +0.16 / -0.20 m forward / back, kept per car in
  the store (`seat`: { id: [ up, forward ] }, this device). `seatEye()` is the eye both the camera and the driver figure use.
- Checked: every car in probe / pose pictures; the real game headless (850 and 22B: clusters in place, seat keys move the eye,
  the store keeps it). Not checked: a real GPU and Martin's screen (panel brightness against the game's exposure: the
  material's `color` 0xc8c8c8 is the knob), the locked cars inside the real game, a keyboard without a number pad.

## Polt's courier car: VW Golf R32 Mk4 (14 Dec 2026)
- Martin, 14 Dec 2026: of the cars offered as the Polt courier's reward he picked "VW Golf Mk4 GTI/R32". `golf4` is the R32.
- Unlock: badges.js `POLT_CARS` { golf4: 3 } (courier level Polt Pro: 25 deliveries and a rating of 4.0, courier.js LEVELS),
  `setPoltLevel` reads store `polt.lvl`; `isOpen` asks `poltOpen`. Garage group 'polt' ("Polt · Polt Pro", the lock box says how
  many deliveries are done); career.js `delivered` calls `c.onPolt` (checkUnlocks) when the level rises; the Polt card in the
  career page shows the car (hub.js `.pc-prize`). The paid unlock opens it like every car that is not secret.
- Model: szymonpasterczyk734's "Volkswagen Golf MK4 1.6/1.9TDI/GTI/R32" (CC BY 4.0, in the file), fetched with the Sketchfab MCP to
  Martin's Downloads\tallinn-racing-cars\golf4.glb -> raw/tr-golf4.glb. It is a kit: every trim's parts in one file, the spare ones
  parked above and below the car, one rim of each kind at the origin, no tyres.
  `node golf4-prep.mjs raw/tr-golf4.glb raw/tr-golf4-prep.glb` puts the R32 together (R32 bumpers, skirts, exhaust, badge; the
  bonnet, the R32 front bumper and the door strips moved into place by offsets measured against their neighbours; the engines and
  radiator dropped; four rims at the hubs with tyres made in the script, material 'tire'; a black sheet behind the grilles),
  then `CARS=golf4 node build-cars.mjs`. The parts hang in a Collada frame (z up, y to the tail). The rim in the file is a
  LEFT wheel (spokes face +x): turning the left ones round showed the barrel from outside.
- Every material came 80 % grey: build-cars `matFix` (silver alloys, chrome, black cabin and trim, dark suspension), paint Deep
  Blue Pearl; colours: blue, Reflex Silver, black, Tornado Red, white. 86 000 triangles, 1 MB. Estonian plates (PLATES from
  carcheck plates()), LAMPS the red band, REV the clear strip at the lamp's foot, two tailpipes at +-0.44. `sit` 0.055 (0.318 m tyres).
- Spec: 3.2 VR6, 241 hp, 320 Nm, 1477 kg, Haldex (awd, split 0.62), six gears. Drive test: 0-100 in 5.9 s (the book says 6.6),
  225 km/h. Engine voice `golf4`: new layout `vr6` (a straight six's order, two rows of three into unequal runners).
- Recorded fallback loops: nothing of a VR6 on Openverse / Freesound; find_sounds.py built them from three V6 recordings
  (DeLorean PRV, Suzuki Vitara, an Alfa V6). A real R32 clip from Martin would replace them (use_recordings.py).
- **pack.py still wipes the clip cars**: after `find_sounds.py` the Batmobile's entry in public/audio/audio.json went back to the
  'Cuda's loops and engine-batmobile.mp3 was deleted, engine-f108.mp3 was re-encoded. Both files were restored from git and the
  Batmobile's entry copied back by hand. Do that after every pack until pack.py keeps `clip` engines.
- cockpit-data.json: the golf4 entry added by hand from build-data.py's output (the wheel is found by shape).
- Cluster (clusters.js `golf4`): the Mk4's blue-lit pair, rev counter left to 8 with the water gauge, speedometer right to 300
  with the fuel gauge, red needles and display; cockpit-dash.json from dash-rects.json r [ 287, 205, 513, 303 ], off 0.015.
- Checked on the check sheets (six views, lamps, plates) and the icon; not in the real garage or on a drive, not by ear.

## Steering wheels from the real cars (14 Dec 2026)
- Martin: every car's steering wheel in the cockpit view must be high detail and as on the real car (the models' wheels were
  8..12-sided low-poly rims; "the Ford rally car's wheel" = the Fiesta WRC). Only the F1 car keeps its model wheel (detailed, carries the display).
- src/steering.js `WHEELS`: per car the real wheel looked up online (Nardi on the 22B, Momo on the Evo VI / F40 / Delta, M-Technic
  II on the E30, M tricolour stitching on the E36 / E39, Volvo 850 / 300ZX / Supra / Porsche 930 / 190E four-spoke pads, Sparco
  R383 + M-Sport button module on the Fiesta, rally suede rims with the 12 o'clock stripe, the 'Cuda's woodgrain Rallye wheel ...):
  D (diameter), rim section, material, stitching, dish, spokes [ angle, widths, thickness, slots ], hub pad or boss, spoke
  button pods, rally button panel. No brand badges or lettering (Martin, 14 Dec 2026: removed the drawn STi / M / Ford /
  Porsche ... emblems and the MOMO / NARDI / RS2 / R32 spoke lettering): pads and bosses stay plain; don't add them back. `off` [ up, forward ] moves a wheel
  that would sink into a crude dash (Porsche).
- cockpit.js `makeSteer` hangs `buildWheel( id )` on the pivot (frame: +z = N, +y up, +x the driver's right); `splitWheel` now
  cuts the model's leftovers out of the wheel's cylinder for every car with a built wheel (Celica's and Quattro's too). The hands
  grip `wheelR( id )`, the rim's centre line. The eye stays where it was (from the data's wheel centre, not the offset one).
- A new car: add its wheel to `WHEELS` from photos of the real one, then look at it: `npx vite --port 5199` and
  `python3 scripts/cockpit/pose.py <id> /tmp/w_ '{"views":[{"a":0},{"a":0,"close":34}]}'` (`close`: a close-up of the wheel, driver hidden).

## The emblem sticker (14 Dec 2026)
- Every car with a real model can carry the player's emblem (src/emblem.js) as a sticker on the driver's door under the mirror
  (Martin: the fixed place where tuning stickers go). car.js `setEmblem( L )` (null takes it off); the placement is found once
  per car id (`STICK`): rays from the left (+X, the driver's side) at a third of the wheelbase behind the front axle, 0.3..1.5 m
  in 2.5 cm steps; the door's width is the widest point under 0.85 m that is not a spike (a row 4 cm past the rows 12 cm under and
  over it: the mirror); the belt line is the top of the full-width band, the sticker's middle 4 rows under it (Supra 8: its
  mirror's foot comes down over the door). A `DecalGeometry` 17 cm square on the panel hit, in the body frame with the plates (it
  drops with the shell in the garage). Textures are shared per emblem (`EMB_TEX`).
- Shown: the player's own car and the garage when they have made an emblem, live-city cars of players who have one (live.js).
  Not on parked city cars, ghosts or the procedural stand-ins. Look a new car over: `python3 scripts/icons/emblem-check.py out <id>`.

## Volvo 850 interior from Martin's photo (14 Dec 2026)
- Martin sent a photo of a real 850's dash and asked for the wheel and the cluster "exactly as in the picture"; the T-5R's own
  cluster was looked up in the app's browser (forum.vccn.no T-5R close-up, matthewsvolvosite 850 cluster).
- Wheel (steering.js `touring`): one black moulding, the airbag cover a rounded trapezoid (pad `wb` foot width, `y` centre
  below the axis, `arch` top edge; `trapRect`), its top edge about level with the wheel centre; broad side spokes from its
  upper corners dropping 7 deg, lower spokes to about 5 and 7 o'clock; no visible stitching. The VOLVO badge on the real pad
  is left off by the no-badges rule.
- Cluster (clusters.js `touring`): dark grey faces with a light ring (`volvoFaces`), combination dial with pump and
  thermometer marks and the "Turbo" arc, speedometer 0..260 over 270 deg with drum trip meter (last figure white) and odometer
  (`drums`), rev counter 0..7 red from 6, olive LCD strip with the live clock under the speedometer (`live`).

## Hands turn with the wheel, the Celica's cabin (14 Dec 2026)
- Martin: "the wheel turns far more than the hands; the hands must turn with it. Slipping only in a power slide on opposite
  lock, or when the wheel is let go and winds back". cockpit.js `Driver.handsOn`: each hand holds its place on the rim (`rel`)
  and turns with it; 1.1 rad from home it lets go and moves over (0.12 s, lifted 5 cm towards the driver, home + 0.55 rad
  ahead in the turning direction), one hand at a time (shuffle steering). Back near the middle the hands walk home. The rim
  slides only when main.js passes `slide`: steering under 0.12 with the wheel winding back, or drift > 0.4 and the rim turning
  faster than 7 rad/s; and past 2.4 rad from home (a key's full-lock flick is faster than any hands). Tuned in Node on steady
  turns of 3 / 5 / 7 rad/s: 9 slipping frames in all.
- Celica GT-Four (Martin called it the Corolla): the cabin's materials (dgray, metal, black ...) hold every face twice with
  normals smoothed apart, so the dash read as grey triangles and the cage as stripes. car.js shades them flat for `celica`.
- Thin cockpits (14 Dec survey, pose.py): Sierra (half the dash missing), Porsche (dash a flat box), Delta, 300ZX, Quattro S1
  (bare). Replacement candidates are listed in the project doc `claude/salongivaade-asendusmudelid.md`; Martin picks.

## Fixes from Martin's list (15 Dec 2026)
- golf4 tyres were inside out (golf4-prep.mjs wound the section inwards, so every face pointed into the tyre and they drew as grey
  barrels). The prep now winds outwards with 64 segments; the shipped public/models/golf4.glb was patched in place (the raw kit is
  in Martin's Downloads, not here): the four `tire` primitives replaced by the same tyre, re-encoded with meshopt.
- golf4 cockpit: a stray upright pane in the `glass` material 30 cm behind the windscreen at eye height (a pale rounded rectangle in
  the view). car.js `dropPane` now takes a per-car box (`PANES`: touring, golf4). The front `material_0` primitive is LINES (white
  outlines inside the cabin) and became `cabin_trim` (dark) in the glb.
- Rims colour: the wheel's tread is now found by shape (a mesh reaching 95 % of the wheel's outer radius is tyre), not only by the
  material's name: the 'Cuda's tyre (material_28, mid grey) took the rim colour. gryaris, i20, sierra have one atlas material for the
  whole wheel: `car.hasRims` is false and the garage hides the Veljed row for them (they used to paint the tyre too).
- Emblem: on both front doors now (`stickerGeo( s )`, s = +1 driver, - 1 passenger, cached as id and id:p), at the door's top front
  corner under the mirror: z = front axle - archR - 0.28 m. `STICK_ADJ` per car [ back m, rows lower, fixed height ]: cuda, touring,
  delta, sierra. emblem-check.py shows the passenger side as a third panel. All 26 cars looked over.
- golf4 tail lamps (15 Dec 2026, Martin: "tagatuled on katki"): the kit's lamps are ~35 flat triangles in white (Golf4_sho), orange
  (Golf4_FR / FL) and black with the upper half of the lens missing, so the cabin showed through as shards. scripts/models/golf4-lamps.mjs
  (run on the built glb) moves the lamp triangles to `taillamp` (red lens) / `taillamp_ind`, turns the rear white strip
  (material_0) into `taillamp_rev` (clear glass, the reversing lamp) and puts a dark red back plate (`lampback`) 2 cm inside each
  lamp, built from rays against the shell so it never shows outside the body.

## i20 livery redone, the R32 plate (15 Dec 2026)
- Martin: "the i20 livery is broken, use the one in the picture" (a 1:43 model of Tänak's #8 at Rallye Monte-Carlo 2025). The first
  paint-i20.py put red and white patches over the bonnet and the front corners (masks on the small front islands). Rewritten:
  navy body, light blue bonnet, red-orange front bumper / arch lips / rear bumper, the white "N" sweep on the doors with a light
  blue wedge ahead of it, a navy diagonal through it and a red-orange line over it, a gold roof with the flag at the front and the
  white number square (red edge) at the back, an orange 8 on a black panel under each front door window. No sponsor marks.
  Looked over from four sides and the icon redone; the black shapes on the bonnet are still the carbon vents (another material).
- "The R32's plate is mirrored": the Polt banner's car picture (.pa-car, the golf4 icon) was flipped with scaleX(-1), which
  mirrored its plate. The flip is gone; the car in the game was never mirrored.

## Tesla Roadster with the SpaceX package (16 Dec 2026)
- Martin: the 2nd-generation Roadster with its cold-gas thrusters, open to everyone at once, real specs. Scope: project doc
  `claude/tesla-roadster-skoop.md`. Handling side (thrusters, jump, barrel roll) is in handling.md under the same date.
- Model: morolucky's "Tesla Roadster (2028)." (Sketchfab, CC BY), fetched with the Sketchfab MCP. The MCP runs as the Windows user
  `marti`: save to C:\Users\marti\Downloads\tallinn-racing-cars\ (the device bridge's own home is another user, and the MCP
  cannot write there), then grant that folder read-only and stage it. -> raw/tr-roadster2028.glb.
- One textured mesh (50 000 triangles, a quarter of real size), staggered wheels. `python3 roadster-prep.py raw/tr-roadster2028.glb
  raw/tr-roadster2028-prep.glb`, then `CARS=roadster node build-cars.mjs`. Wheelbase 2.85 m (Tesla publishes none):
  4.55 x 1.91 x 1.12 m, tyres 0.308 m, track 0.785.
- Second pass (Martin, 16 Dec 2026 evening: "the model is hairy / low poly, at least fix the tyres, they are broken"): the prep
  now drops everything in each wheel's cylinder (TOL 1.1 of the fitted tread ring) except the rim's face (inside RIM 0.74, outer
  side: material 'rim', the model's picture) and makes a new tyre (64 segments, rounded shoulders, 'tyre') plus a dark barrel and
  back plate ('tyre_inner'), all FIT 0.0785 (the front arch is tight). The body's normals are made again with a 38 deg crease
  (`creased`: split where faces meet sharper), so the wedge's panels shade flat with crisp edges instead of in blotches.
- car.js DEFS `roadster`: `fixed` (the atlas is the silver livery), `noRev`, `jets`, `frontWell: false` (new: no drawn liner at
  the front, its top stood through the low front wings as black boxes; the rear ones stay), LAMPS the thin red bars under the
  wing [ 0.52, 0.815 ], the four tail nozzles in the black panel at x +-0.17 / +-0.35, y 0.38 (lamp sheet).
- The ten thrusters (Tesla, Oct 2026: four in the tail, one pointing down at each corner, two at the front for yaw): car.js
  builds the six others (corners at track + 0.06, 0.3 up, 0.36 / 0.38 in from the ends; nose ones 0.56 out, pointing out
  sideways) and `car.jets( C, Y )` sets them from drive.js `v.jetC` / `v.jetY`. Every jet is `jetGeo` (an open tube 1 m
  long, 7 cm across at the nozzle, 0.84 m at the end) with `jetTex` (fades along the length in streaks), white, additive.
  Check: `python3 /tmp/jshot.py`-style calls of icons.html `jets( id, [ { roll, C, Y, nos, y, dir } ] )`.
- No cabin in the model (the glass is a brown picture): no cockpit-data / clusters entry, the cockpit view falls back to the bonnet.
- Sound: no engine at all. audio.json engines.roadster `{ ev: true }` (pack.py writes it for an `ev` entry in masters/engines.json);
  audio `evOn` turns the engine voice and the recordings off and `evSet` synthesises the motors: the electrical note (rpm / 60
  x 4 pole pairs), its 2nd harmonic, the reduction gear's whine (rpm / 60 x 9), the inverter's stepping tone under ~70 km/h, a
  hum of current under load; louder on load, thin on regen. Thrusters: `jetBurst` (take-off, touch-down), `jetDown` (the landing
  burn), the rear thrust reuses the nitro hiss. engine-render.mjs skips `ev` cars.

## Fabia redone: livery, arch tubs, no drawn liners (17 Dec 2026)
- Martin: "the colours are out of place, the wheel arches have flaps hanging loose from the body and body paint inside them,
  the livery is of very poor quality; look the car over from every angle". What was wrong: (1) the first paint-fabia.py
  picked old-livery texels by colour inside each triangle and turned old lettering black, leaving black blots and ragged half
  triangles of the old paint; (2) the inside of every arch (the flares' inner faces, the tub walls) is mapped on the body
  atlases and showed white and green; (3) car.js's drawn liners (`well`) hung below the flared arches as black flaps;
  (4) the atlas was cut to 1024, so the bars went soft; (5) the bonnet and roof carry an underside skin at the same place
  (it z-fought white through the bars), and some faces (the door shut faces, ...) are mapped onto other faces' texels.
- Pipeline now (raw file in Martin's Downloads\tallinn-racing-cars\fabia-rs.glb -> raw/tr-fabia_rs.glb):
  `python3 -I livery/paint-fabia.py raw/tr-fabia_rs.glb raw/tr-fabia_rs-livery.glb` (writes $TMP/fabia-livery/orphans.json),
  `node fabia-prep.mjs raw/tr-fabia_rs-livery.glb raw/tr-fabia_rs-prep.glb $TMP/fabia-livery/orphans.json`,
  `CARS=fabia node build-cars.mjs` (src is the prep file). DEBUG=1 on the painter: livery / trim split in flat colours,
  DEBUG=3: 2 cm height stripes with 0.5 / 0.6 / 0.65 / 0.7 m lines and non-side faces yellow, DEBUG=4: unpainted base magenta.
- paint-fabia.py: whole triangles are livery (repainted from scratch at 4096, saved 2048) or trim (kept as the file drew
  it: window frames above a belt rising 0.69 -> 0.82 m to the tail, splitter, diffuser, tailgate glass surround, road-facing
  faces, the roof scoop, small dark atlas islands = bonnet pins, hooks, the grille). Design in the forward frame: a mint line
  under the belt, five emerald bars on the doors with raked, stepped ends, emerald sills / lower bumpers whose edge runs round
  each arch 0.34 m from the hub, mint lines over them, black intake round the front mesh, four bars on the bonnet and roof
  (driver's side, short of the bonnet pins), 21 on black plates on the front doors and big on the roof, spoiler black (its old
  maker's name gone). "Orphan" faces (owning under 90 % of their own texels) under the belt get a plain material in the
  design's colour there, snapped to the four livery colours (Fabia_r5_2018_external_plain, four extra materials).
- fabia-prep.mjs: faces round each axle facing it (arch skin) and the upright tub walls inboard of the tyre get `arch_liner`
  (near black, rough); it names the livery picture 'livery'. build-cars.mjs `bigTex` (new): pictures by that name stay at
  2048 (the URI is set to the name so the second, 1024 pass skips it). 3.2 MB.
- car.js DEFS `wells: false` (new): no drawn liners at all for that car (the Fabia's own tubs are dark now).
- Checked from every side in pictures (.cache/look style: perspective views, overview, wheel close-ups from low, bonnet, roof,
  rear 3/4) and the icon redone. Not checked in the real garage or on a drive.

## Hyundai's electric N cars: Ioniq 5 N NPX1, N Vision 74 (19 Dec 2026)
- Martin, 19 Dec 2026: "add these 2 electric cars", two Sketchfab links. `ioniq5n` = ddiaz-design's "2024 Hyundai Ioniq 5 N NPX1
  Concept". His N Vision 74 link (nevskiy) is not downloadable; of four downloadable ones he picked outpiston's "2023 Hyundai N
  Vision 74 Concept" = `nvision74`. Both files say CC BY-NC-SA 4.0 and are CSR2 game models (the Ioniq's page says so); Martin
  was told, licences are his side (13 Dec). Both open to everyone from the start, like the Roadster.
- Raw files: Martin's Downloads\tallinn-racing-cars\ioniq5n-npx1.glb, n-vision-74.glb (Sketchfab MCP) -> raw/tr-ioniq5n.glb,
  raw/tr-nvision74.glb; `CARS=ioniq5n,nvision74 node build-cars.mjs`. The CSR2 layout of the R34: wheel meshes of their own,
  calipers on the body, a plain paint material (`paint`, tintable; colour 0 is the model's own grey / silver).
- build-cars.mjs, new: `evenWheels` (the N Vision 74's wheels are staggered, 0.355 / 0.37 m: the front ones are scaled to the
  rear size) and `lower` { mat, y0, y1, d } (its headliner lies in the roof skin's plane and came through the paint as dark
  flecks once the skin was thinned: the cabin's top sinks 2 cm). Its budget is 115 000 with `err` 0.003 (122 000 triangles,
  2.0 MB); the Ioniq 103 000 triangles, 2.6 MB. Ioniq `matFix` Int_Color_2 dark (seats read white at noon).
- car.js DEFS: `wells: false` on both (the models have their own dark tubs; the drawn liners stood out past the body as black
  slabs), `exhaust: []` (no tailpipes, so no nitro flames), `sit` 0.11 / 0.085 (settle.mjs y - 0.56). No PLATES entry: the
  Ioniq keeps its own "NPX1" plate. **LAMPS / REV heights for a car with `sit` are the lamp sheet's height + sit** (the sheet
  draws the lowered shell): Ioniq brake lamps the outer pixel blocks of the bar, reversing lamps in the bumper's pixel strip;
  N Vision 74 the red pixel blocks in the tail band, `noRev`. `STICK_ADJ.ioniq5n`: the emblem sits under the black wedge.
- Specs (vehicle.js, Hyundai's figures in the comments): Ioniq 478 kW / 770 Nm, awd split 0.37, 2 200 kg, one 10.65 reduction,
  r 0.38 (the model's tyre; the real 275/35 R21 is 0.363); N Vision 74 500 kW / 900 Nm, rwd, 2 472 kg, 40 : 60, reduction
  9.2 (not published). drive-test: 0-100 in 3.8 s (book 3.4) and 4.4 s (book 4.0), 255 / 248 km/h. The N Vision 74 is a
  hydrogen fuel cell hybrid in real life; in the game it is a battery car (Martin asked for electric cars).
- `ev: true` in both specs; sound = the Roadster's synthesised motors (masters/engines.json and public/audio/audio.json
  `{ ev: true }`, added by hand: pack.py was not run). The battery and the chargers (.claude/rules/charging.md) went to main the same
  day on Martin's word: both cars run on the battery (played headless in the Ioniq: 20 % at the start, the low warning,
  a full charge at Enefit on Endla, a combustion car refused at the stall).
- Cockpit: cockpit-data.json entries from build-data.py's logic for these two ids only (`paddle`; slab set by hand to
  [-0.13, 0.08], the models' deep hubs with the N badge stood through the built wheel), steering.js `WHEELS` (N three-spoke
  in Alcantara with blue thread and button pods; a plain suede racing wheel), clusters.js `evScreen` (speed, power /
  regeneration meter, D / N / R, battery from `fuel`; `pixel` = the N Vision 74's stepped bars) laid over the models' own
  screens (dash-rects.json; nvision74 needs mode "fit"). The white-edged shapes low behind the Ioniq's wheel are its pedals.
- Checked in pictures: six views, lamp sheets, roof close-ups, icons, emblem, cockpit poses. Not checked: the real garage
  and a drive in the game (no map in the container), the sound by ear, a pad, a phone.

## The Supra's cabin closed from the inside (20 Dec 2026)
- Martin, with a cockpit picture: "fix the Supra's model inside, you can see through it". The export has no headliner, pillar trims or
  front seats: the painted shell was the ceiling, sky showed between the roof's edge and the thinned window frames.
- `node scripts/models/cabin-lining.mjs supra` (run once on the published glb; after a fresh build-cars + split-paint run it again) adds
  `cabin_lining` (the shell's triangles the cabin sees, 7 mm further in) and `cabin_trim` (a band round the windscreen, both side
  openings and the rear window, the pillar behind the door glass, the dash corners); the white, grey and beige parts go dark. 8 600
  triangles, 2 draws. An opening's edge is found by rays sweeping out from its middle until they meet paint. Gotcha: a band laid
  straight on from the shell comes out over bulging glass and roof; it follows the chord to the glass and is clamped 9 mm
  under the paint. Check the outside close up too (roof edge over the side windows), not only the cockpit.
- car.js `SEATS.supra` (rounded, scale 0.88: the headrests came through the roof at full size). Seat pieces of all three `SEATS`
  cars are now merged: two draws a seat instead of eleven.
- The light copy (lod/supra.glb) is unchanged.

## Steering wheels cut from each car's own outline; every cabin looked over (20 Dec 2026)
- Martin: "you have used one generic wheel, put the right wheel in every car; look the other cabins over as well". The wheels of
  14 Dec were one pattern with other numbers (bar spokes, a rounded box). src/steering.js is rewritten: `WHEELS[ id ].plates` are
  outlines in rim radii (right half, mirrored), read off photographs of the real wheel (image searches in the app's browser), plus
  discs, rings, bars, bolts and buttons; parts of one material are one mesh (3..15 draws, 20..40 k triangles, inside only).
  The photographs corrected plain errors: the Supra has THREE spokes (was four), the 930 a wide ribbed pad between two bars with
  a slot at each end, the Group A Delta a two-spoke Momo with a silver bolted ring, the 'Cuda spokes at 10 and 2 o'clock, the
  F40 plain spokes and a yellow horn button, the N Vision 74 a flat foot, the rally cars button plates of their own shape.
  Still no badges or lettering. Check buildWheel() head on next to the photographs, then each wheel in its cockpit.
- Gotchas: normals of a plate are computed (the flat face is cut into long triangles and read as scratches); TessellateModifier
  needs enough passes (16) or it leaves cracks that sparkle.
- cockpit.js `CUT`: hub / spoke / column leftovers of the model's own wheel came through the new hubs on ten cars.
- car.js `CABIN`: cabin materials that read wrong (E30 and 300ZX pitch black, the Sierra's cloth metallic and sky blue, S1 and E36
  polished dash). Porsche: `cabin-lining.mjs porsche` (the red shell was the ceiling). `SEATS` all rounded.
- Still thin, needs another model (Martin picks, `claude/salongivaade-asendusmudelid.md`): Sierra (half the dash missing), 930,
  Delta and 300ZX (bare box dash), Quattro S1.

## Wheels that wobbled: camber modelled into the mesh (20 Dec 2026)
- Martin: "the wheels of the new Hyundais flap about, as if bent into an 8". The CSR2 exports have the suspension's camber INSIDE
  the wheel meshes (Ioniq 2.0 front / 2.5 rear, N Vision 74 1.5 / 2.0 degrees); the game turns a wheel round a level axle, so
  the tyre's edge swung 2 to 3 cm from side to side every turn. Camber belongs on the pivot (wheels.js `CAMBERS`).
- scripts/models/true-wheels.mjs: without `--write` it measures the lean of built models, with it it straightens them in place (hub
  and rolling radius kept). build-cars.mjs does the same for `trueWheels: true`. **Measure every new car**: lean over about 0.3
  shows. It reads the tyre's side walls: "too coarse", or a yaw / lean that differs between left and right, is not a measurement.
- See it: `roll( id, [ wheel ... ] )` in scripts/icons/icons.html, each wheel at 0, 90, 180, 270 degrees.
- Straightened the same afternoon on Martin's yes: R34 (2.0 degrees on all four, the same CSR2 layout) and Fiesta (2.6 / 2.1). Not
  touched: i20, 0.6. The Fiesta's thinned tyre is coarse: its radius by angle still varies by a few mm.

## Opel Omega 3000 and Saab 900 Turbo (20 Dec 2026)
- Martin: the cars Keila's and Paldiski's tokens open (badges.js TOWNS; the paid garage opens them too).
- `omega`: szymonpasterczyk734's Opel Omega A kit (Sketchfab, CC BY); scripts/models/omega-prep.mjs takes the plain 3000 out of it (no Lotus, rally or taxi parts, no "2.0i" / "CD" badges).
  204 hp 24V, rear drive, 1480 kg. `saab900` was first Nieve5677's five-door 900 GLE of 1979; replaced the same evening, see below.
- Engine voices of their own (engine-voices.js); the recorded fallback loops are borrowed (omega: m3e36, saab900: sierra). Nobody has listened to them yet.
- The Omega keeps its own boot wing (SPOILER_AT false); the Saab's wing stands on the tail. Its steering wheel is fitted by hand and its gauges sit in a built pod.
- PI 475 (D) and 320 (D). Check sheets seen: six views, lamps, plates, icons, garage, cockpits. Spoiler sheets need `PACK=/models/spoilers.glb` on the dev server.

## The Saab is the RBM Turbo 16S (20 Dec 2026, evening)
- Martin: the game's Saab must be the car at saab-heritage.fr "Saab 900 Turbo 16S RBM" (1989, three doors, Airflow kit, whale tail,
  16 in three-spoke Aero rims, RBM's 401 hp build), and the old five-door GLE goes. Built at 401 hp on his word.
- Model: stefanvanderweele's "Saab 900 T16S Aero" (3D Warehouse; GLB is locked there, Collada downloaded on Martin's account) ->
  scripts/models/raw/tr-saab900-t16s.dae (inches, z up, nose towards -y, colours only). `python3 -I scripts/models/saab900-prep.py
  raw/tr-saab900-t16s.dae raw/tr-saab900-prep.glb` (needs numpy, trimesh, pycollada, shapely, mapbox_earcut, embreex), then
  `CARS=saab900 node build-cars.mjs`, copy to public/models, `node scripts/models/split-paint.mjs saab900`.
- What the prep does: SketchUp wrote every face's back side again in one "glass" material: those become `cabin_lining` (an exact
  reversed copy; the game draws front faces only, so it never shows outside and needs no offset). Some front faces were modelled
  facing in (the front plate's mount among them): rays from each face both ways (embree; windows count as walls) turn a face
  round only where its outer side is clearly free. The first try, an offset of 6 mm along the back face's own normal, put lining
  over the paint and hid the front plate. Materials named and coloured (Airflow bumpers and skirts painted like the body); the
  tail as on the RBM car (red band with the plate between the lamps, all cells red but the upper outer amber; the model had
  another market's lamps); the dash fascia burr walnut (photos img-8273 / 8275); the gold BBS-style rims go, the Aero rims
  (outline after img-8234: three swirled windows, big flat cap, polished lip) and 205/50 R16 tyres are built in the prep at the
  model's hubs, plus front calipers (`wheelKeep`). The lining and the tyres are skin in build-cars (`skin`, `skinWheels`).
- car.js: DEFS colours graphite grey first, `sit` 0.038 (settle y - 0.56), twin pipes [ 0.434 / 0.509, 0.245 ], PLATES f [ 0.4, 2.042 ]
  r [ 0.57, -2.503 ] (level on the flat bumper face / panel; plates() only samples +-4.5 cm and its tilt sank them), LAMPS / REV
  from the lamp sheet, STICK_ADJ 0.1 back (the door's front edge). cockpit-data found by shape
  (the HAND entry is gone), dash-rects r [ 190, 205, 540, 298 ] in the model's own binnacle, steering.js Nardi Classic (silver
  spokes, plain blue button), clusters.js orange needles, 240 km/h, rev counter to 8.
- Spec: 401 hp, 490 Nm at 5007, 6900 rpm, 5MT with a limited slip, ~1300 kg (not published), r 0.308. drive-test 0-100 4.9 s,
  268 km/h (claimed: over 270). PI 320 (D) -> 1119 (A); pi-parts row redone. Engine voice: 16V, GT28RS, chirping dump valve.
- Checked: six views, lamp sheet, plates, cockpit poses, icon, emblem. Not checked: the real game, a drive, the sound by ear.

## The second secret car: GMC Vandura, the A-team's van (23 Dec 2026)
- Martin: "lisa see auto mängu ja peida Vabaduse väljaku maa-alusesse parklasse unlockitavaks autoks", with his own file: "GMC Vandura
  1983 A-team van", 3ddd / 3dsky model 2893044 (a .rar with a 3ds Max file, an FBX and the textures). He was told the file is not CC BY
  like the Sketchfab cars and said it is a free model; licences are his side (13 Dec).
- The file is an archviz model: ONE mesh, 550 000 triangles, 30 V-Ray materials called "Material #n", decimetres, nose at -x, z DOWN in
  the mesh (the node turns it), the texture links lost in the FBX. Pipeline:
  `FBX2glTF --binary --input Vandura.FBX --output raw/tr-vandura.glb` (godotengine/FBX2glTF release binary),
  `node vandura-prep.mjs raw/tr-vandura.glb raw/tr-vandura-prep.glb <texture folder>`, `CARS=vandura node build-cars.mjs`, copy to public/models.
- vandura-prep.mjs: materials named by their index in the file (a contact sheet with one material red at a time told what is what);
  the livery (grey over black, the red stripe) is the model's own "Unwrap_korpus 2.jpg" on the body's first texture coordinates
  ('livery', `bigTex`); the tyre material also held the steering wheel and dash parts (cut by place); marker lamps amber in front, red behind;
  the plates' own material is plain trim (the model carried a Nevada plate picture; no Estonian plate, the car is `fixed`).
  **It thins the file itself, part by part** (BUDGET per material, 140 000 triangles, 2.1 MB): build-cars' `budget()` left 99 000 triangles
  in the tyres and 4 800 in the body, or took the mirrors and the spoiler off; `tris: 170000` there is only a ceiling. The tyres (106 000
  triangles of tread blocks) are turned again from their own outline, with a red rim ring to a 15 in bead (the source drew the rim's outer
  half as a picture on the side wall). Springs, shafts and hub nuts only thin with `simplifySloppy`. The turbine rims do not thin (33 000).
- Scale: wheelbase 125 in (3.175 m, the long G-15) gives the real 2.02 m body width; 5.34 m long with the bull bar and the spare.
- Spec (vehicle.js): 5.7 l small-block, 165 hp net, 373 Nm, THM350 three-speed, 3.08 axle, open differential, 1 900 kg: the real van,
  slow (drive-test 0-100 in 10.4 s, 164 km/h). `camBack` 1.6 / `camUp` 0.5 (new spec keys, main.js): the chase views stand further back
  and higher, and under a low slab the camera stays behind the tail (the nearest views sat inside the van). Any long car can take them.
- PI: the physics gave -407 (a lap 17 s slower than the Omega). scripts/pi/build.mjs `piFrom` is now floored at 100 (`piRaw` unfloored,
  which parts.mjs uses for a part's points). pi-parts.js: the vandura row was added by hand from `node scripts/pi/parts.mjs vandura`.
- car.js DEFS: `fixed`, `sit` 0.048, `exhaust: []` (side pipes under the sills: no tail flame), LAMPS the red upper part of the tail lamps
  [ 0.78, 1.02 ], REV the clear strip under it; the drawn arch liners stay.
- Sound: engine voice `vandura` (stock 350, mild cam, long side pipes). The recorded fallback borrows the 'Cuda's loops (`like`, audio.json
  entry copied by hand); `npm run sounds` was not run for it.
- Cockpit: the model's wheel is one mesh with the dash, the shape test finds no ring: build-data.py HAND (fitted to the source's rim),
  entry added to cockpit-data.json by hand. steering.js: GM's two-spoke truck wheel. clusters.js: two round pods, the speedometer in
  miles to 85 (as US cars of 1980..89), fuel with water / oil / volts, no rev counter; dash-rects `pod` (the dash is a flat box).
  **The steering wheel and the cluster were drawn from memory, not from photographs** (the rule says photographs): look them up.
- Hidden (secret.js SPOTS, badges.js SECRET_CARS): in the car park under Vabaduse väljak, the west wing, the bay before the Ingeri
  bastion's limestone face (x 179.75, z 346.2, nose north to the lane), under a lamp. No armour: within 8.5 m on its level the player is in it.
- Checked: six views and lamps (carcheck), cockpit poses, the icon; **the real game headless** (map fetched): the van stands in its bay
  seen from the lane, driving up swaps the car, the achievement fires, the chase view in the garage and on the street. npm test.
  Not checked: a drive with the physics by hand, the sound by ear, FPS on a device, a pad, a phone.

## The Vandura is the television van, not the stock one (24 Dec 2026)
- Martin, asked whether the real 165 hp van should be livelier: "peab olema jah telesarja paugupill". vehicle.js: a built 350 (about
  385 hp, 570 Nm, 6 100 rpm), 3.73 axle with a limited slip (0.4), grip 0.86, `wheelie` 0.6, `popRpm` 2600 (bangs on every lift);
  engine voice with a hot cam's lope, short side pipes, pops 0.5. drive-test: 0-100 in 5.0 s, 200 km/h on the limiter in third.
- Grip 0.86, lsd 0.4 and arb [ 12000, 12000 ] are what the handbrake turn needs on this wheelbase (bar 18.3 deg; it gets 18):
  more grip or a tighter differential and the tail no longer comes round (13 deg at grip 0.95).
- PI: the floor of 100 in scripts/pi/build.mjs stays but no car is on it now. pi-parts.js row from `node scripts/pi/parts.mjs vandura`.
- The lines above about the stock spec (165 hp, 10.4 s, PI 100) are history. Not checked: a drive by hand, the sound by ear.

## The Vandura's shell from the inside: `cabin_lining` and a bulkhead (24 Dec 2026)
- Martin: "seestpoolt välja vaadates seinad paistavad läbi kõik", in the cockpit view and from the chase view through the rear windows
  (one saw the street through the walls). The source's body is single sheets and the game draws front faces only: from the cabin there
  were no walls, roof or floor. Nobody had looked from inside before it shipped: the check sheets are all from outside.
- vandura-prep.mjs: `cabin_lining` (dark, rough) = the triangles of the paint, the floor, the lamps, trims, chrome, the black parts and the
  red ones again, turned round and thinned to a third with open edges locked (27 700 triangles); never seen from outside, so no offset.
  Without the lamps and trims a bright square stood in the wall at each; without the black parts a slit between the rear doors.
  Plus a two-faced bulkhead ahead of the pedals (under the dash one looked out through the grille).
- 168 000 triangles, 2.35 MB now; `tris` in build-cars.mjs is 220 000 (a ceiling only: `budget()` must not run on this car).
- **For every new car: look from the driver's eye in all four directions and through the rear window from the chase view** (glb-check.py
  with the camera inside: small `dist`, `cx / cy / cz` at the head). Left as they are: the spoiler's feet show red in the roof's rear
  corners inside; the roof hatch behind the cab lamps is the model's own glass.
- Checked: glb-check from inside (ahead, back, both sides, down, up at the roof), pose.py cockpit views with the game's car code, the six
  views from outside. Not checked: in the real game on a device.

## The Skyline R34 in plain Bayside Blue (25 Dec 2026)
- Martin: keep the model, take the Fast and Furious skin off, leave the Skyline its original blue. `node scripts/models/r34-blue.mjs` on
  the published r34.glb (after build-cars.mjs, once): the livery texture off the paint material, plain 0x1248a6, the film's plate texture gone.
- The stripes and decals are cut INTO the panels (nothing lies under them): do not delete them, the body gets holes. Their normals were
  crooked at the cuts and read as dents in one colour, so the script reads the paint's normals off the surface again (sigma 3 cm, 32 degrees).
- No longer `fixed` (Martin, same evening): its paint material is named `paint`, six factory paints in the garage (Bayside Blue first), and
  it carries Estonian plates (PLATES r34; the rear one low, over the short Japanese recess, clear of the reversing lamps).
  Wheels, wing and body kit as before. car-info text, icon redone.
- public/loading/vabaduse(.webp, -s.webp) and og.jpg showed the silver car: the same picture with the paint recoloured, the printed areas
  filled from a render of the game's model through the matched camera. The 2688 px original on Martin's computer is still silver.

## BMW M3 E46 and Lancia Stratos HF, the streak's first cars; where a model comes from (26 Dec 2026)
- **Look inside the .glb before using a model, whatever licence its page states**: material and node names tell where it was taken from. Turned down on 26 Dec:
  M3 GTR (`KIT00_BODY_*`, `BASE_A`: Need for Speed), Porsche 992 GT3 R (`EXT_/INT_`, `GEO_RIM_BLUR`, `WorldGridMaterial`: Assetto Corsa), McLaren F1 GTR
  ("KUNOS" on the sill), Mazda 787B ("Model by ... (Roblox)", uploaded again by another), Porsche 911 GT3, Huracan, BMW M Hybrid V8, two Silvia S15.
  F1.08 and 205 T16 in the game come from one of the same uploaders: not looked into yet.
- `m3e46`: MMC Works, CC BY 4.0. `scripts/models/m3e46-prep.py` sets the front wheels straight (modelled turned 20 deg). `stratos`: James Slater, CC BY 4.0;
  `scripts/models/livery/clean-stratos.py` takes the sponsors, names and plates off the livery; colours, 10, HF and LANCIA stay.
- Guesses: clusters and steering wheels of both drawn from memory, not from photographs; no search for their own engine recordings (loops borrowed from m3e36
  and zx, the engine voice has its own entry). The M3's ceiling shows the body's blue from inside.
- Martin, 26 Dec 2026: **no model is bought.** Free ones whose author made them, or another car as good. The files from other games stay out (see below).
- The Stratos has its own `slide: { keep: 0.6, power: 0.8, ask: 0.6, spin: 0.6, front: 0.05 }`: without it the slide after the handbrake fell to 18 deg
  (power-drift-test asks for 20); now 33..36. After a new car run `scripts/pi/parts.mjs <id>` too and put the row into src/pi-parts.js.

## RX-7 FD, GT3 R01, GT40 Mk II and the third secret car (26 Dec 2026)
- Looked for clean models of the S15, 992 GT3 R, F1 GTR and 787B: none. JUSTGAME's 787B is `LOD_A_BODY_mm_ext`, `BONNETCAM` (GRID's names), E.sarra's has 2 800
  triangles, niev's 935 says nothing of its origin, yarzav's 935 K3 is non-commercial. Taken instead, all CC BY 4.0, each its author's own work:
  `rx7` Lexyc16 (day 14), `lmgt3` "Race Car 01" by toddeppe, a car of no make (day 21), `gt40` JEROLDINA (day 30), `groupc` "Le Mans Race Car" by Naudaff3D.
  Spare: Toyota AE86 by Lexyc16 (CC BY; take the shop's lettering off the door).
- The same names (`LOD_A_`, `INT_NEEDLE`, `BONNETCAM`, "a Real Racing 3 model") are in older cars of ours: rally, evo and others in build-cars.mjs. Not dealt with; Martin told.
- Lettering off: livery/clean-lmgt3.py (Goodyear, 24h Le Mans); rx7's tyre picture (Bridgestone) dropped in `matFix`. The GT40 had none.
- build-cars.mjs `thin` { material: triangles }: for sources of millions of triangles (GT40 3.15 M -> about 170 000); `sloppy` for engine and cabin. `budget()` alone
  left 218 000 in the GT40's engine and nothing of its cabin.
- `groupc` (name in the game "Le Mans R26") has the 787B's engine figures. Hidden on Silja Europa's car deck, by the bow (secret.js `onDeck`), 13 m off the bulkhead:
  at 7 m the chase camera stood in the wall. Voices: new layouts `rotor2`, `rotor4` (one burn a rotor a turn).
- Cockpit: lmgt3 (its own GT3 wheel) and gt40 (right-hand drive, `EYE` 9 cm down) have it, with the general dials, no clusters of their own. **rx7 and groupc have no cabin
  (closed black glass): no cockpit view**, the camera takes the bonnet.
- Checked: drive-test, power-drift-test, npm test, check sheets, both cabins, a street and the ferry in headless Chrome. Not: sound by ear, phone, pad, `npm run sounds`, FPS on a device.
