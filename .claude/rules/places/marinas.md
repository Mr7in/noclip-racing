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
- **The boats** (24 Dec, morning: Martin's computer back online, "find low poly boats and put it live"): `node scripts/models/build-boats.mjs` -> src/boats-geo.json
  (91 kB, fetched when the first harbour is built): "Sailboat" by 10660404 (her sails and boom taken off, the one-colour hull painted: red bottom, deck,
  aluminium mast), "Luxury Motor Yacht - Low Poly" by mehras1365, "Low Poly Fishing Boat" by muyayaconcept; 420..500 triangles each, CC BY (CREDITS.md).
  The open day boat and the RIB are still drawn in marinas.js `kind()` (two Sketchfab day boats were tried: a generated mesh that fell apart when thinned,
  a file with its backdrop in it), and so is **every boat on the tiers under Kõrge**. defs.py `TYPES` carries the models' own beams.
- Cost at Kakumäe, the car on the quay looking over the basin: tier 0 (stand-ins, every second boat) 40 -> 43 calls, 69 000 -> 81 600 triangles; tier 4
  (Sketchfab boats, all 191) 59 -> 62 calls, 901 000 -> 961 000 triangles (+6.6 %, over the perf gate's 5 % at this one view). Thin `tris` in build-boats.mjs
  if the floor asks for it.
- **One mesh a harbour** (every boat, walkway and finger merged when the car comes within 1.3 km), no shadow pass, nothing per frame, nothing solid. Tiers
  under Kõrge draw every second boat and hide a harbour past 900 m. Flags are flags.js' (9 m poles, cloth 2.4 x 1.53 m), their foot on world.height.
- Flags: Tallinn's harbours `ee` + `tln`; Leppneeme, Rohuneeme `ee` + `viimsi`; Muuga `ee` + `maardu`; Lohusalu, Paldiski `ee` alone (the drawing of
  Lääne-Harju's flag was not found, only its colours). No harbour's own house flag: none could be checked against a source.
- Not done: Miiduranna, Kalasadam, Paljassaare, Tilgu, Pirita's river basin east of x 5000 (no sheet fetched), the north pontoons of Noblessner (past
  z -2000), boats that rock, anything a car can drive onto.

## The water's edge crawled (Martin at Kakumäe, 24 Dec 2026): see places/harbours.md
