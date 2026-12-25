---
paths:
  - "src/railway*.js"
  - "src/rail-lines.json"
  - "public/rail.bin"
  - "scripts/rail/**"
  - "src/linda*.js"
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

## Left
- Barriers, lights and signs at level crossings. Rail Baltica crosses the Narva line level at 9490,2700 (a grade-separated crossing is being built). Balti jaam's throat has 3..4 % for one 12 m step at its bridge.
- Not checked: a real GPU, a phone, sound by ear.
