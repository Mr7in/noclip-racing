---
paths:
  - "src/railway*.js"
  - "src/rail-lines.json"
  - "public/rail.bin"
  - "scripts/rail/**"
  - "src/linda*.js"
  - "src/stops*.js"
  - "src/stops-data.json"
  - "src/crossings.js"
  - "src/railrace.js"
---

# The main railway lines, Elron's running trains, the terminal "Linda" (25 Dec 2026)

Martin, 25 Dec 2026, by name while the freeze held: T1's wheel turning, "heita välja ka seal kõrval olev Rail Baltica terminal ... joonise pealt", "ehita välja see raudtee ka kogu
meie mapi ulatuses, et raudtee nagu see vall ja kõik oleks ilusti ehitatud", "pane sinna mõni Elroni rong ka liikuma ... mapi äärest läbi Ülemiste kuni Balti jaama ja välja".

## The lines: scripts/rail/build.py -> public/rail.bin, src/rail-lines.json
- `python3 scripts/rail/build.py REFDIR`. REFDIR (not in git) = OSM `relation/<id>/full.json` as rel_<id>.json: 1405240, 9725783 (Elron R31), 1405182, 9726752 (R14); rbfull.json = 12646139 (Rail
  Baltica); yard.json, keila.json = `map.json` of the boxes named in the script (switches are in no relation).
- Lines: `ei` east edge -> Balti jaam, `wo` -> Paldiski, `wi` back, `eo` -> east edge, `wk` out and over a switch to Keila's inbound platform, `rb1..3` Rail Baltica (its `construction` ways) to the map's south edge.
  A point every 12.5 m with the RAIL HEAD's height: over dips on a bank, at most 1.25 % where free, level with every street it crosses, at a deck's height on a bridge.
- **The rails' height is ours, not the ground's.** The lidar saw the building pit at Ülemiste (36 m where the tracks lie at 44): `HOLD` / `HOLD_RB` set it there. Heaps and road banks narrower than 150 m are cut, not climbed:
  world.js levelTile brings terrain nodes within 4.6 m of a line down to 0.42 m under the head (`eachBed`).
- roads.js draws no rail where a main line lies (`trimRails`); sidings and yards stay the map's own. In the box `YARD` all the map's old tracks go.
- Decks stay structures.js'. All agreed with the bed beside them to 0.8 m but #19 at Rahumäe: a phantom 7 m too high (its height was read off something over the track), now `g`; #12 (Rail Baltica over a street) got `y`.
- src/railway-rules.js: the data, the bank a car drives on (`railTop`), clearance, the plan. src/railway.js: squares of 500 m, two meshes and the wires each. No masts on Rail Baltica (none stand yet).

## The trains
- A plan by the wall clock (`trainsAt( seconds )`), the same for every player, no state. 5 trains enter per 48 min (one to Paldiski, four to Keila): about ten on the map, at one spot one every 8..10 min a way.
- `node scripts/rail/test.mjs` (npm test): no two trains on the same rails, no jump at a turn. `--search` finds STARTS again after any change of lines or halts.
- Fleet's models, articulated in three cars. A train does not brake for a car: the car is thrown aside (`run`). It sounds its horn 150 m before a street's crossing.
- `python3 scripts/rail/drive.py`: all 28 street crossings both ways at 50 km/h, under the terminal, over a bank, a car on the rails.

## Linda: src/linda-rules.js (where), src/linda.js (drawing)
- Plan: key plan of sheet 3196_EP_AR-5-087 (ZHA / Esplan, 18.12.2020; ttja.ee, PT läänetunneli plaan), vectors, scaled by platform 3 = 230 x 9.3 m (Rail Baltic Estonia): the hall comes out 181 m, published "about 180 m".
  Place: OSM platform way 1493729837. Height: up to 20 m over the street. Look: five views on railbaltica.org (July 2025).
- It is drawn **finished**, as Martin asked; in December 2026 the floor slab is laid and the roofs' steel stands. Completion: end of 2028.
- Estimated: every height but the top, the roof's section, stairs, piers, doors, where the plant rooms' doors are. Not built: the bus terminal, the square's paving and trees, tunnels, platforms 4 and 5 east of 200 m.
- `LINDA_CUTS`: map houses OSM no longer has. `LINDA_LEVELS`: heaps of the pit on the north square.

## Every line, platforms, crossings, the race (26 Dec 2026)
Martin: "tee kõik rongiteed korda ... trassid viaduktidega ... sellises korras, et seal saab ka autoga sõita", a challenge and achievements for chasing the train, Elron's own skin,
"kõik need uued perroonid ja katusealused".

### Branch lines
- `python3 scripts/rail/build.py REFDIR && python3 scripts/rail/stops.py REFDIR`, **always both, in this order**: stops.py moves the halts so that a train stands along its platform. After it `node scripts/rail/test.mjs`
  and `race-test.mjs` (npm test). REFDIR also needs `all.json`, Overpass over the map's box: `( way["railway"](59.17,23.95,59.56,25.12); node["railway"](...); way["public_transport"="platform"]["train"](...); relation["railway"="platform"](...); ); out body; >; out skel qt;`.
- `b0..b13`: Kopli, Kohila / Saku, Riisipere, Kloogaranna, Muuga / Maardu, freight. No train runs there (`run` false); `e: 0` = no wires. A branch meets its main line at the main line's height.

### Bridges a car can drive over
- `railTop` serves the deck from parapet to parapet for who is up there. structures.js: a railway bridge has a low concrete edge and a steel railing; its floor is a ground hook (`it.floor`: deck and banks), its
  top, fill and end faces are drawn but **not solid**: a car's spheres caught on them at the joints. `overTracks`: an outline's edge the rails cross is an end, however aslant. `joined`: a long side nearer than 1.6 m
  to another track (twin decks) is a plain slab side, no railing.
- Deck 17 (10493,-1240, the freight line over Peterburi tee's junction) had its outline up to 3 m off the track and its height 1.5 m low: `o`, `r` and `y` by hand from the line.
- `python3 scripts/rail/drive-all.py decks|stops|gate`: the game's physics over every deck both ways, along every platform, through a barrier. `ONLY='[[x,z]]'` or `ONLY='["Hiiu"]'` for some, with a trace.
  **One browser at a time**, two run out of memory. State: 72 deck drives clean; 44 of 46
  platforms; Pääsküla's 2.8 m platform is too narrow past the canopy, at Keila the way on from the platform's end is blocked.

### Banks at the bridges, the ground beside the rails, crossings laid properly (26 Dec 2026, afternoon)
Martin: at Tondi the bank went straight on from the viaduct while the track turns; find all such places; no holes on, over or under a bridge or a crossing, no clipping, nothing that throws a car.
- **Bridges of our lines get no bank from structures.js** (`ours`): it heaped one straight on along the deck's axis, up to 90 m, over the curved rails; nearly every railway bridge had it. The line's own bank (railway.js) follows the
  curve, its last row lies along the deck's end (`slant`, also in build.py) and closes with a wing wall down into the ground. Only sidings the map alone knows still get one, as wide as the sidings and under our bed.
- A deck shorter than 26 m takes its height from the line: a culvert between two points of the line stood on the rails as a bare plate.
- **`railCut`: open ground beside a line stands below the bed**, both what is seen (`visGround`) and what a car stands on. The terrain's own nodes are not brought down beside a street or a deck (the street hangs on them), so the meadow lay over
  the rails there; behind one bridge 25 m of track were buried.
- `railTop` serves at level crossings too: without it a car stood up to 0.6 m inside the ballast beside every crossing.
- build.py ends a bank at the first street that lies lower, walked along the bank itself; it lay over streets that pass under a bridge.
- `scripts/rail/streets.py` measures the game's street against the rails at every crossing -> streets.json; build.py brings the line to the five that were 0.26..0.51 m off (`keep`). Order after a change: build, stops, streets.
- Crossings have panels (crossings.js `panel`): slabs with the rails let in, laid on the street as it is; between carriageway and footway they run through and carry a car (`fill`).
- **Checks.** `scripts/rail/scan.py OUT.json decks|crossings`: heights of what is drawn, from above and from under the deck, against the rails and against the ground a car feels (`covered`, `sunk`, `void`, `phys`, `lip`, `bump`, `under.*`).
  About 20 minutes; dev server must not reload meanwhile. `drive-all.py cross` (172 drives) and `under` (every street under a railway bridge, 94 drives). The test's clock keeps trains away: a train standing at Tondi was the old "touch" there.
- State: decks 72 drives, crossings 171 of 172 and under 92 of 94 clean. The three left: two of the test's own lines leave the street (12658,4842; -819,968), one wheel climbs a pavement's edge by the wall at -834,55.
- `scan.py` says `under.void` where the ground stands higher than the slab's underside (culverts, abutments) and `void` at decks 14 and 21, which lie outside the map: neither is a hole. A `lip` of 0.25 m along a street's edge is the street's cell mask, wider than its asphalt.
- Left: the siding beside the Tehnika bridge (-822,64) has a steep bank with a ragged foot at the street.

### The stops: src/stops-rules.js (where, what a car stands on), src/stops.js (drawing)
- 32 stops, 46 platforms from OSM: 550 mm over the rail head, ramp 9 m at each end, falling 1.45 m; the gull-wing canopies, leaning lamps, white name boards (one baked sheet, `stops/names`), a railing behind side platforms.
- Legs and lamps stand 0.5 m from the back edge: a car is 2.44 m wide for the walls (two spheres of 0.62). Nearer to the rails it caught.
- **`groundNormal` reads the ground a metre either side of a wheel.** Near the platform's edge one of those lay on the ballast, the wheel stood on a tilted plate and the car crept to a stop on level paving. stops.js answers for itself there.
  Any new raised floor needs the same.
- Estimated: platform widths where OSM has a line only (3.3 m), where doors and canopies stand along a platform, that every stop has the same canopy.

### Level crossings: src/crossings.js
- 43 places from `sites`: St Andrew's crosses at all, half barriers with lights and a bell at the 14 OSM marks. Closed 480 m before a train. The barrier breaks and is whole after the train. A post stands at least 3.6 m
  from the rail's middle, square to it: on an aslant street it goes back along the street.
- Estimated: half barriers at all fourteen (some may be whole ones or crossing lights only).

### Against the train: src/railrace.js, achievements 212..220
- Three sprints: Tondi - Nõmme (the train 5:17), Saue - Keila (6:51), Lagedi - Ülemiste (7:15). The race's own train leaves with the start; rails and platforms count as road; the train's distance left is on the HUD, its time in the
  results. Not in the daily race or the career.
- railway.js `tricks()` tells achievements: beside a train, past it, close in front of it, hit by it, jumped over it, metres on rails; stops.js: platforms visited.

### The train
- scripts/models/fleet/flirt.py + pack-elron.mjs: a FLIRT of our own after photographs, 1 917 triangles a cab car, 654 the middle one; graphite and orange, unit number, name, destination board. The Swiss RABe 523 shell is gone.
  Estimated: 61 m long (three cars for every unit; the real ones have three or four), door places.

## Left
- Rail Baltica crosses the Narva line level at 9490,2700 (a grade-separated crossing is being built). Balti jaam's throat has 3..4 % for one 12 m step at its bridge.
- Not checked: a real GPU, a phone, sound by ear.
