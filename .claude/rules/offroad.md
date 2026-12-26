---
paths:
  - "src/wheel-contact.js"
  - "src/wade.js"
  - "src/vanaka*.js"
  - "src/vanaka-data.json"
  - "src/offroad.*"
  - "scripts/vanaka/**"
  - "scripts/offroad-test.mjs"
  - "scripts/golden*"
---

# Off-road: the 4x4, its wheel contact, the Vanaka trail

## The first 4x4 and its trail (26 Dec 2026)
- **Live for everyone** (Martin, 26 Dec 2026: "ei pea olema peidetult. Pane täitsa public"; it was behind `?offroad` for a few hours). The Defender is open from the
  start. The freeze on new map detail was still on (`ok: false`): this trail went live on his word, it is not a precedent.
- In the game: Võistlused, Maastik (`off` in kinds.js, RACE, RACE_PICK); a sand brown pillar in the first gate; a player in a road car gets the Defender from the
  menu. The clock is free roam's (src/offroad.js), no `game.run`; main.js `offDone` keeps the time, board `off.vanaka` (a time board with its recording).
- Loaded beside the start. A drive that starts within 2 km of the hill waits for it (`trySpawn`), because the streets there are built by its rules
  (`goneWay`, `bare`, `clearAt`); when the file does not come (`offFail`) the city goes on without the trail.
- **One driving model** (the council, approved by Martin): `driveStep` runs every car. Only the wheel's contact differs, and the car's own data picks it
  (`spec.tyre` = src/wheel-contact.js), never the place or the speed. Rocks and stumps are solid for every car.
- **Old cars are bit for bit the same**: `node scripts/golden-test.mjs`. `--write` only after a handling change Martin asked for.
- The contact: about 45 points a tyre, a bed that is softer with less air, solid axles with a mass of their own, belly points, sinking and digging in soft
  ground. Low range and locks engage by themselves (`range()`): he asked for real physics that is easy to drive.
- Tyre pressure: the two gear buttons while the box is automatic, or the panel's minus and plus. It follows over seconds (`barT`).
- Hooks on the world: `fine` (ground with every stone, the detailed contact only), `pool` (a ford's level); `ground` has only things a road car rolls
  over (up to 0.17 m), the taller ones come through `treesNear`. The map's footpaths that run along the trail are left out (`beside`).
- The trail: src/vanaka-core.js reads src/vanaka-data.json, built by scripts/vanaka/build.py from the 1 m lidar. **Real**: the hill's ground and where the
  sand is. **Guessed**: the trail's line, the ford, the mud, the humps, every rock, log, stump and root.
- Checks: `node scripts/offroad-test.mjs`, `node scripts/vanaka/robot.mjs` (1.0 and 1.4 bar get through, 2.4 stops on the sand, road cars stop at the
  first log), `python3 scripts/vanaka/shots.py OUT` drives it in the game and takes pictures; `ONLY="Vanaka rada" python3 scripts/perf/places.py` (in budget 26 Dec: longest step 8 ms, 1.5 MB).
- Not made: a cockpit, an engine recording of its own (the synthesized voice plays), a winch, ruts, water spray, a ghost to race on the trail.
- **The name players see is "Vanakas"** (Martin, 26 Dec 2026), in both languages. File names, board ids (`off.vanaka`, `off.vanaka-moto`) and code stay `vanaka`, so no record is lost.
