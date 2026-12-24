---
paths:
  - "src/marinas.js"
  - "src/marinas-data.json"
  - "scripts/marinas/**"
  - "scripts/marinas-test.mjs"
---

# Small harbours: pontoons, moored boats, flags (24 Dec 2026)
- Martin: "small launches and sailing boats in the small harbours like Pirita and Kakumäe, cargo ships in the industrial ones, find simple models on
  Sketchfab, make the harbours live, and a flag everywhere: Estonia's, Tallinn's or Harku's out of town, or the harbour's or parish's own."
  The cargo ships were there already (places/kopli.md, 22 Dec: Kopli 4, Muuga 6, Paldiski 5). This is the rest.
- **scripts/marinas/defs.py** lists the harbours: `box` (game x0, z0 north, x1, z1), the mix of boats, how full, `moor` (basins without pontoons),
  `flags`. Eleven: Kakumäe, Pirita, Noblessner, Lennusadam, Old City Marina, Leppneeme, Lohusalu, Rohuneeme with boats; Muuga, Kopli, Paldiski flags only.
- **Three steps, in this order**:
  1. `python3 scripts/marinas/probe.py [id]` (dev server running): where the GAME has water in the box, scripts/marinas/water/<id>.png. Not the terrain
     tiles read offline: the game shifts them half a cell, lays sea-shallows.json and the harbour raster over them (Kakumäe's basin is 1.1 m of land in the file).
  2. `python3 scripts/marinas/build.py <10 cm sheets> [debug folder]` -> src/marinas-data.json. pontoons.py reads the walkways off the photo (bright, under
     7 m wide, standing in water; Otsu finds the water's tone). A walkway is cut to the game's water, boats lie bow or stern to it every 4.1 m, a finger
     between every second pair; no hull on land, in a walkway or in another hull. `moor`: boats along the game's own shore, 1..3 m off it.
     **Look at <debug>/<id>.jpg**: the photo, the game's shore in red dots, what was laid, the flags as red rings.
  3. `node scripts/marinas-test.mjs` (npm test).
- **src/marinas.js**: five kinds of boat drawn in code (a lofted hull and boxes, 90..150 triangles, colours in the vertices). **They are stand-ins**: Martin's
  computer, which holds the Sketchfab connection, was off that night. Candidates that were found (all CC BY): "Sailboat" by Mysticmojo (1 100 faces),
  "Small_sailboat" by Miozmus (779), "Simple Low poly Boat" by jeweljohn (800). A model goes in at `kind()`: positions and colours as plain floats, bow +x,
  waterline y = 0, at the nominal length of defs.py `TYPES`.
- **One mesh a harbour** (every boat, walkway and finger merged when the car comes within 1.3 km), no shadow pass, nothing per frame, nothing solid. Tiers
  under Kõrge draw every second boat and hide a harbour past 900 m. Flags are flags.js' (9 m poles, cloth 2.4 x 1.53 m), their foot on world.height.
- Flags: Tallinn's harbours `ee` + `tln`; Leppneeme, Rohuneeme `ee` + `viimsi`; Muuga `ee` + `maardu`; Lohusalu, Paldiski `ee` alone (the drawing of
  Lääne-Harju's flag was not found, only its colours). No harbour's own house flag: none could be checked against a source.
- Not done: Miiduranna, Kalasadam, Paljassaare, Tilgu, Pirita's river basin east of x 5000 (no sheet fetched), the north pontoons of Noblessner (past
  z -2000), boats that rock, anything a car can drive onto.

## The water's edge crawled (Martin at Kakumäe, 24 Dec 2026): see places/harbours.md
