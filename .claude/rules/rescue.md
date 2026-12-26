---
paths:
  - "src/rescue*.js"
  - "src/rescue.css"
  - "src/siren.js"
  - "src/tank.js"
  - "scripts/rescue-test.mjs"
  - "scripts/tank-test.mjs"
  - "scripts/models/rescue/**"
  - "scripts/landmarks/town4.py"
---

# Väljakutsed: the fire engine and the ambulance (Martin, 26 Dec 2026)

Martin: two minigames, opened by driving into the station; Lilleküla (Paldiski mnt 47) and Retke tee 1; both houses built out, above all Lilleküla; the vehicles
drive out of the house; the water in the tank is simulated and the engine can go over; a siren to switch on, one of them really mad. His answers on the cards:
driving only (stop in a box, the crew does it), ambulance to the patient and on to hospital with the ride's smoothness counting, one callout at a time, time with
seconds for knocks, red lights and the oncoming lane allowed, fixed callouts with boards and random ones for XP, one station of each first, the vehicle in the garage
as a reward, real colours and words, **no official emblem**.

- **Rules `src/rescue-core.js`** (pure; `node scripts/rescue-test.mjs`): `SITES` (bay = where the vehicle starts, gate = the pillar in the next open bay, cam = the camera
  of the drive out), `JOBS` (f1..f4, m1..m4, boards `resc.<id>`: time boards with a recording like a sprint's), `HOSPITALS`, the patient, `RescueBook` (store `resc`: found, count).
  A callout names a street, never a house number: the events are made up. Every target lies on a street of the navigator (checked with `nav.nearestStreet`): do the same for a new one.
- **Scene `src/rescue.js`**: parked vehicles (170 m), the pillar's stop, the run (`modes.js` type `rescue` calls `run`), the fire at the nearest house front (24 rays, once the houses are in),
  smoke / flame / water in ONE instanced draw (`plume`), people merged from `rescue-people.glb` (asked for when a callout starts), blue lights (the model's material named `blue` + two sprites), the panel `#resc`.
  `show()` films the way out of the bay: the chase camera had its back against the garage wall.
- **Lent vehicle**: `selectCar( id, true )` does not touch the store; `game.stop()` -> `rescue.end()` -> the player's own car is back where it stands. `carOpen` stays false
  meanwhile, so nothing unlocks by mistake. After 6 callouts of a kind (`badges.js RESCUE_CARS`) it is the player's; group `resc` in the garage.
- **Costs**: knock 3 s (vehicle.impact > 0.16, not the ground), roll-over 6 s, patient's missing condition x 0.3 s; at 0 the callout is lost. The clock stands while the crew works.
- **Physics `src/tank.js`** (`spec.tall = { h, water, len, hz, z }`; drive.js applies it): the load's centre `h` above the body's, water as a damped pendulum across and along the tank.
  h 1.04: a bend at 45 km/h holds, 60 with most of the lock goes over; at 1.02 only 80 does, at 1.06 already 45. The threshold is sharp: run `node scripts/tank-test.mjs v` after any change.
  `tall` also switches off: donuts (the van stood still at full lock and throttle), nitro, the drag race, sports-car limits in the tests. The engine curve is the real one x 1.35.
- **Siren `src/siren.js`**: synthesised, no recording. Figures from Federal Signal's PA300 sheets: 725..1650 Hz, wail 13 / min, yelp 200 / min, priority 1300 / min, hi-lo 435 / 585 Hz.
  HULL = yelp + priority + air horn stabs, ours. H on / off, J next tone (also L3), L air horn; three buttons on the panel for touch. Which siren the Estonian vehicles carry today is NOT
  confirmed: an old post on a rescuers' forum names Federal Signal.
- **Engines**: `VOICES.scania` (12.7 l diesel six, 500..2250 rpm), `VOICES.sprinter` (V6 diesel), `diesel: true` = no blow-off asked for by the test.
- **Models** (second pass, 26 Dec 2026 midday, after seven Sketchfab models Martin pointed to). Build: `python3 -I scripts/models/rescue/scania.py`, `python3 -I .../sprinter.py`,
  `python3 .../people.py`, then `node .../pack.mjs` (needs bpy, `@gltf-transform/*`, sharp). Sources go to `scripts/models/raw/src/` (git-ignored; links in CREDITS.md).
  - Used: `sprinter-2006.glb` (Max, CC BY 4.0; its page also says "inform me of your usage": Martin's to do) = the ambulance; `medic-ehbo.glb` (ustoopia, CC BY 4.0) = every person.
  - **Not used, and why**: Scania P310 crew cab (niev): names and materials of a shop's catalogue model (`Scania_P-series_(Mk1f)_...`, `LicPlate_black`), no word on who made it.
    Sprinter ambulance (savelliy07): its parts are named `AM98_001_ambulance_eu`, Evermotion's Archmodels vol. 98, a paid collection. Firefighter tip A (kifir), stretcher (abcmilkman) and the
    P124 scan (Firefighter Vision): CC BY-NC, and the game takes money. xjm0813's firefighter is kifir's again. The P124 was looked at for the rear's layout; nothing was taken from the file.
  - The Scania stays our own: hollow cab with glass, seats and dash, openings in the face, rear with chevrons, ladder and light mast. The rear's furniture is after the Swiss P124: no photo of the Rescue Board's rear was found. No hose reels (none on Martin's side views).
  - People: `people_pose.py` sets poses through the skeleton (`aim( bone, direction )`; keep the imported pose as the base, not the rest pose), `people.py` paints four outfits into one 1024 picture and adds
    helmet, mask, bottle, hose, stretcher. rescue.js merges a group into one mesh, one draw. Suit colours: medics after Martin's photo, the firefighters' navy with yellow is a guess.
  - Livery 1536 px (Scania), 1024 (Sprinter, people): at 2048 the place gate failed.
- **Houses `scripts/landmarks/town4.py`** (landmarks `lillekula`, `kiirabi`): built from nothing on the orthophoto turned along the axis + the 1 m lidar, looks from press photographs.
  `Face` = a wall's own sheet ( r right, h up, d out ), `gate` / `raised` = a door shut / run up, `room` = inside walls and a floor on the map's own ground. `python3 scripts/landmarks/look.py <id> views`
  draws a baked landmark alone in seconds. Parked cars are kept off both forecourts (src/nopark.js `DOORS`).
- **Guesses**: Retke tee's garage (which doors, the sign TALLINNA KIIRABI on it, the inside), everything on the yard sides, Lilleküla's inside, weights 16.5 t and 3.3 t.
- **Seen** in headless Chrome: both callouts from start to results, own car into the bay -> found -> callout, garage, menu page. A robot drove Lilleküla -> Tehnika and Retke tee -> Vilde tee -> patient aboard
  by itself. **Not seen**: a real graphics card, a phone, a pad; the siren and engines have not been heard by anyone.
- Next (Martin: "expand later"): more stations, other vehicles, callouts of several stops.
