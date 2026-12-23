---
paths:
  - src/landmarks.js
  - src/landmarks-data.json
  - scripts/landmarks/**
  - public/landmarks/**
---

# Landmarks by hand (Martin's list, 22 Dec 2026; built the night after)
- Martin asked for every landmark of the list that stands on the map, and gave all permissions. That order is why they were built while the
  detail freeze of map-constitution.md was on. Out, not on the map: Jägala juga, Rummu, the Viru bog car park.
- **In here**: raekoda, oleviste, niguliste, toompea (castle, Pikk Hermann), margareeta, kadriorg, kumu, estonia, lennusadam, baltijaam + pavil,
  patarei, glehn, bussijaam, tornimae, raamat (Rahvusraamatukogu), linnahall, purje (Pirita olympic centre), klooster (Pirita convent), keilajoa
  (castle), loomaaed (north gate), piritasild, keilajogi (the river in Keila-Joa's park), ripp1, ripp2 (its two hanging bridges), obelisk and teekond
  (Maarjamäe: the 35 m obelisk, which the game did not have at all, and the two black walls of the memorial to the victims of communism).
- **scripts/landmarks/song.py** (23 Dec 2026): laululava, tuletorn, raaditorn, vaanasild, drawn from nothing off photographs, lidar and published sizes.
- **How one is made** (`python3 scripts/landmarks/build.py [id ...]` -> public/landmarks/<id>.bin, src/landmarks-data.json; needs the photo packs in
  `.cache/`): the solid is the map's own LOD2 block (`shape`, grouped by building attribute; the photo model is finer but has holes, used only for raekoda,
  margareeta, glehn), each plane gets one clean material (specs.py `skin`), then windows, doors, pilasters, cornices, lettering are put on the wall
  by a ray at ( s, y ) read off elevation sheets: s = x cos a - z sin a for a view from heading a (0 = from the south, 90 = from the east), y = metres
  above the sea. Built from nothing (skin None): klooster, loomaaed, the bridges, the river.
- **Runtime** (src/landmarks.js): two draws at most, body and details (details within 330 m on the light path, 700 m else), own BVH hooked on
  `W.closest` / `W.raycast`. `CUTS` take the map's block and photo walls away (world.js passages, flagged `lm` so a landmark is not cut by its own outline);
  streets that run through one stay open (`open`). Loads at 1500 m. The light path shows them to 700 m.
- **Triangles are wound to their normal** in `Out.tri`: the material is two-sided, and one wound the other way was lit from the wrong side (the zoo's
  roof and the bridge's paving came out nearly black).
- **Pirita sild**: the deck stays the map's. `LOW_RAIL` (roads.js) turns its solid parapet into a kerb there, `clearAt` drops the map's lamps on the median, and
  the landmark brings the brown railings (solid), paving, 21 planters (solid) and 4 Y masts, each at its place on the 2023 orthophoto.
- **Keila-Joa**: the map had grass where the river runs and a concrete slab for each hanging bridge. The slabs go (`deckGone`, DROP_DECKS); the river's cells were
  grown on the 1 m lidar (scripts/landmarks/keila-river.json, drawn 0.16 m over it, no floating physics: it is shallow rapids). The falls and the pool are
  src/keilajuga.js. The hanging bridges are solid as a whole: for people, not cars.
- **Guesses** (no source seen, so L1 until one is): the rhythm of windows on back and yard sides, lettering style of BALTI JAAM and TALLINNA BUSSIJAAM, the
  town hall's clock face, the look of Keila-Joa castle's porches (left as plain blocks), the convent's small annexe in the south-east (still the map's block).
- Photographs were looked at for reference only; none is in the repo or the game.
- Local pictures of the old town and the centre come out black or with garbled photos on the full tiers: the software renderer runs out of memory (the same before
  this change). Take them on tier 0.
- A passage box is lengthened 1.2 m both ways for a landmark (src/landmarks.js build): the photo model's wall stood in front of it and shut Suur Rannavärav.
  After a change run a check that street points near the landmark keep 1 m to `W.closest` (done for all 25, 23 Dec 2026: no street newly blocked).
- Seen in pictures, 23 Dec 2026: TV tower, Maarjamäe, Vabaduse väljak with its church and column, Raekoja plats. The song stage and the Vääna-Jõesuu bridge were passed the same night and were
  both plainly wrong (Martin, next morning): **a review means the game's picture beside photographs of the real place from the same side**, never the picture alone. Not reviewed: the shopping centres (rebuilt the day before); Järve keskus has no facade of its own yet.

## Martin's list of 23 Dec 2026: scripts/landmarks/town2.py
- **In here** (his order overrides the map freeze, as above): bussijaam2 (platform roofs), trammid (7 trams, places in trammid.json: only tracks under the open
  sky, the map's own hall covers the others), viru, olympia, turg (Balti jaama turg), toll (Suur Tõll), vanapagan (officially "Kalevipoeg",
  Glehn's), marjaplatvorm (the seaside platforms over Pirita tee), speedway (wall, catch fence, banks, stand, pylon).
- `Car` in town2.py makes any long vehicle from a plan, two leans and a colour-by-height function; `label( o, put, n, txt )` writes on a frame: **a text on a face whose normal is -nn needs -r**, else it reads mirrored.
- Pirita sild: `abutment()` in landmarks.js closes the ground at the north-east end; the slabs are in specs.py. Kloostrimetsa's tape on the bridge: scripts/tracks/pirita-tape.py, run after dress.py.
- **Guesses**: Suur Tõll's funnel colours and deckhouses, the flags' number and places, Kalevipoeg's looks beyond his outline, the market's window rhythm. Nothing was copied from a photo: orthophoto, lidar, facade views, press pictures.
- Wikimedia Commons answers 429 after a handful of requests from the workspace: do not hammer it.

## Martin's second list of 23 Dec 2026: scripts/landmarks/town3.py
- **In here**: perroonid (Balti jaam's slabs, lamps, signs, overhead line; src/platforms.js drives on the same slabs: the build writes src/platforms-data.json), bus_front (the bus station's front, called by specs.py `bussijaam`),
  virukeskus, kaubamaja, euroopamaja, lennulaevad (museum ships ashore and afloat, crane, piers, yachts), eestilipud (now the row along the car park by Pirita tee). viru (town2.py) got its front to Narva mnt; lennusadam (specs.py) its front to the plaza.
- `Frame( ux, uz )`: a site's own axes; `box`, `text`, `shops`, `poster` work in it, so a wall is one number. The Viru block, Kaubamaja and Euroopa maja share `VK`. `split=` cuts the map's blocks at heights, so `skin` can colour a wall in bands.
- `rot.py`-style check: turn the orthophoto along the site's axis with a metre grid and read every edge off it. The platforms, the plaza's rings (12.15 m each, centre -113,-1760), piers and ships came from that.
- Lidar read the museum ships ashore as hills: `levels` in src/world.js brings the terrain nodes under them down to the quay.
- The gallery over Gonsiori is the landmark's own box on columns: the map's solid would have shut the street.
- **Guesses**: which shop's name hangs over which window and what the posters say (the shops do exist in the centre), the number of flags (the row's line and ends are from the orthophoto), hull details of the ships, which Elron train stands where.
- src/ground-paint.js: the plaza's dark rings and Rannamäe tee's walkers' half, draped on the map's ground when the car comes near.

## Kaubamaja, second build (Martin, 24 Dec 2026): town3.py `kaubamaja`, `fashion`
- The first build was wrong (invented slits, three roof names, Christmas posters). Now every window, wall and canopy is read off elevations of the photo model (packs of facades/v1 drawn
  square on in the `VK` frame), looks off photographs: Commons "Kaubamaja street in Tallinn", "Tallinna Kaubamaja Laikmaa street" (2021), In Your Pocket (Gonsiori corner). **No name on the roof.**
- `L.spin` -> `spin` in landmarks-data.json -> `turningSign()` in src/landmarks.js: a sign that turns on its mast, one draw, 14 s a round. Place and size (5 m, on the lift shaft over Gonsiori) from its shadow
  on the 2023 orthophoto; the 14 s is a guess. It is a plain letter K, and names are plain type in the chain's colour (mall-law article 6): the store's own mark is not drawn or traced.
- The corner posters are our own drawing (`fashion`), not the store's campaign; the real ones change every season.
- **A solid that reaches into one of the map's passages gets a wall across it** (passageCaps): keep canopies and columns clear of the Gonsiori underpass (s 904.2..938.9, t < 213.8, under 12.1) and the arcade's pavement (s 886.2..890.8, under 10.1).
- `L.P` must also cover the photo model's own canopies, or its blurred walls hang in front of the shop windows (seen only with /api passed on: scripts/perf/serve.mjs).
- **Not seen / estimated**: the shop windows' rhythm, posts under Laikmaa's canopy, the courtyard side.

## Walls drawn twice, one shader for all (24 Dec 2026)
- Martin: hotel Viru's end wall shimmers, other facades too, and coming there the game stood still for 3 s. `stall` events of that minute: `render` 1.8 s and 6.5 s.
- **The same map block in two landmarks**: the map has hotel and centre as one block, so `viru` and `virukeskus` both drew the tower, 16 500 m2 within 1 mm in two colours.
  `L.less('viru')` in the second one's spec drops what the first one's baked .bin already draws (build the first one first). `node scripts/landmarks/overlap.mjs` (first in npm test) fails
  over 6 m2 shared by two landmarks; `-v` also lists two colours in one plane of one landmark (`GAP=0.006` for real fights only: at most 33 m2, 24 Dec).
- **Passages closed twice**: world.js closed its cut (ceiling, side walls) where a landmark had taken the block away and closes it itself (`open`): the Gonsiori underpass, Balti jaam's ways. Now left to the landmark.
- **One material, one program** (`material()`): the foot of the haze is a number a corner (`lk.y`), the origin comes from the matrix. Before it was a program a foot height: 6, 12, 30, 60 m compiled one after another on the way into
  town. An unseen mesh puts it among those compiled behind the loading screen. Kristiine to Viru headless: 4 landmark programs on the way -> 0, compiles on a drawn frame 12 -> 6 (the TLN tokens are staggered now as well, modes.js).
  Not proven to be the whole of the stall: watch `stall` events near Viru.
- **Garages** (malls.js `buildGarage`): the coloured strip on every parapet stood in one plane with the panel (Ülemiste, 268 m2, all sides, all decks); the panel ends under it now.
- Pictures of one place at a time: two headless browsers on tier 4 run the box out of memory.
