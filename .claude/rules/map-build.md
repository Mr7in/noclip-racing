---
paths:
  - "scripts/prepare-city.mjs"
  - "scripts/prepare-names.mjs"
  - "scripts/prepare-structures.mjs"
  - "scripts/pack-city.mjs"
  - "scripts/fetch-city.mjs"
  - "scripts/city.json"
  - "scripts/area.json"
  - "scripts/validate-map.mjs"
  - "src/area.js"
  - "src/packs.js"
  - "src/robot.js"
  - "src/devmap.js"
  - "src/devviews.js"
  - "scripts/poi/**"
  - "scripts/sweep/**"
  - "scripts/photo/**"
  - "scripts/bot/**"
---

# Map build, map sweep robots, hand-marked faults

## Map: built by hand, not on deploy (Dec 2026)
- The play area is the polygon in scripts/area.json ([ E, N ] in L-EST97 metres, 523 km2: Tallinn, Viimsi, Maardu, Loo, Jüri, Peetri,
  Kurna, Luige, Männiku, Laagri, Tabasalu to Rannamõisa; the bay is left out). The game reads the same file (src/area.js) for the wall,
  the teleport limit and the grey part of the map. Terrain frame: E 526..562 km, N 6570..6606 km (18 x 18 tiles of 2 km).
- `npm run city` builds public/city from Maa-amet and OpenStreetMap data (prepare-city, prepare-extra, prepare-names, pack-city).
  It needs about 8 GB of downloads; set CITY_CACHE to a folder to keep them (lod2/<town>.zip, veg/<town>.gpkg unpacked, dtm5/, Tallinn.osm.gz)
  and FORCE_CITY=1 to rebuild. Towns and their file names are in TOWNS in prepare-city.mjs.
- Chunk files are packed per square kilometre (pk_<c|t|o|n>_<px>_<py>, scripts/pack-city.mjs, read by src/packs.js).
- The deploy only downloads the finished map: scripts/fetch-city.mjs reads scripts/city.json (version, parts, sha256) and fetches
  city/<version>/part-NN from the R2 bucket through /api/r2/. After a rebuild: tar + gzip public/city, split into parts of at most 90 MB,
  upload under a NEW version name (never overwrite, responses are cached for a year), update city.json, push.
- Ground images public/ground/g_<tx>_<ty>.webp (750 px, tile index in the terrain frame) are made from the orthophoto archive in R2
  (ortho/2026-z12, named by the old frame: old tx = tx - 2, with m1 / m2 for -1 / -2). Since Dec 2026 only the roofs use them.

## Map 2026-12-05a: pavements along streets, parking and stop signs (Dec 2026)
- build-ground.py: outside the base map's footways, ETAK's traffic area (1:10 000, it spills over lawns and yards) is a pavement
  only within 5 m of a carriageway edge.
- prepare-extra: prop 31 (blue P, props.js) where a car road crosses the edge of a public surface car park of 600 m2 or more
  (not access private / no / customers_only), at most two a car park, on the arriving driver's right (about 1 700 signs);
  prop 30 (bus stop sign on a pole) instead of a shelter where OSM says `shelter=no` (267 stops).
- Full rebuild as run on 5 Dec (2 cores, 8 GB): Tallinn.osm.gz (bbbike), kataster zip, fetch-tar.py (only road, walk, yard, square
  are used: stop it after `square`, about 45 min) + export-tar.py, ETAK from
  `https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&andmetyyp=ETAK&dl=1&f=ETAK_Eesti_SHP_<transport|kolvikud>.zip&page_id=609`
  + export-etak.py, fetch-dsm.py (5 min), prepare-extra (90 s), build-ground.py (11 min), pack-city, then plan-paint.py (17 min),
  build-tracks.mjs, build-poi.mjs, build-signs.py. The paint plan came out the same as on 2026-12-04b (the roads did not move).
- `pkill -f <script>` also kills the background shell that runs it; stop a step some other way.

## Map sweep: robot drivers find what is broken (9 Dec 2026)
- Martin's "agent army" idea, stage 1: scripts find faults at no token cost, agents only fix them. scripts/sweep (README there):
  sweep.py runs probe.js in one headless page per 750 m tile (rendering off): every car road rolled at 0.5 m on world.ground()
  and the street hooks (step, seam, crest, dip, tilt, solid, narrow, low, water, hole, grass) plus 6 physics drops a tile
  (fell, flip, stuck, launch). report.mjs clusters and scores them. First full run (map 2026-12-05a, ~2.5 h on 2 cores):
  4 321 km of road, 4 640 drops; second run (probe fixed, harbour trench gone): 1 037 places worth fixing, 191 serious (the first
  run's 3 336 were mostly probe seams). The latest list is in scripts/sweep/latest.
- Fix by cause, not by place: one generator fix (prepare-extra, roads.js) clears hundreds of finds. After a fix, run the tiles
  again (`python3 scripts/sweep/sweep.py x,z ...`) and look at the place with view.py before pushing.
- Never edit src/ while a sweep runs on the vite dev server: the page reloads and every tile after that fails.
  `FORCE=1 python3 scripts/sweep/sweep.py x,z ...` is needed to run tiles again that already have a result.
- Deck ends over ramps (9 Dec 2026, night): a deck segment is filled as a capsule, so its round end (half the slab wide, flat at
  the end's height) and raised junction discs lay a flat deck level over the ramp that goes on from the deck; the car took the
  deck there (yRef > v - 1.5) and met a 0.2..0.3 m step on the ramp's slope (Pärnu mnt at Tallinn-Väike, 26 cm). roads.js marks
  such cells (`CAP`) and, once every way is in, clears them where a ground street lies within 0.6 m; the deck gap filler skips
  those cells too. Re-sweep of the 108 tiles with height finds: steps 441 -> 274, step places worth fixing 130 -> 59, serious
  191 -> 158. No jump was found under the Endla rail viaduct at Kristiine keskus (every lane, 60 / 100 km/h, real physics).

- Stage 2, what the eye sees (10 Dec 2026, Martin: crooked lines, pavements where there are none, bridges; the robots must find
  them too). Offline, no browser:
  - `OF=<10 cm sheets> python3 scripts/sweep/paint-photo.py [x0,z0,x1,z1]` (5 min, all 446 sheets: `scripts/paint/fetch-ortho.sh`,
    25 min, 11 GB): every planned line sampled every 0.5 m against a 1.6 m photo profile across it: on (paint within 0.15 m), off
    (paint 0.25..0.8 m beside: the line lies beside the real one), bare (clear sunlit asphalt, no paint; shadow counts as blind),
    blind. Shifting the photo by 0.5 m drops the match from 49 % to 9..27 %: the georeference is right. Writes per-line scores.
  - `python3 scripts/paint/photo-fix.py` (DRY=1 counts): drops lines the photo shows no paint for (70 % bare of what it sees,
    12 m at least: phantom centre lines on residential streets, lines in tram corridors, dashes run on past their end) and moves a
    line that lies steadily 0.25..0.8 m beside real paint onto it, eased in over 12 m from a chunk edge (a moved piece at a chunk
    edge made side steps) and never onto a raised pavement (the line would sit under the slab). First run: 338 lines gone,
    420 moved; paint on real paint 54.4 % -> 58.6 % of what the photo sees, phantom runs 583 -> 266. Run plan-paint, then
    fix-crossings, then paint-photo + photo-fix.
  - `python3 scripts/sweep/surface-check.py [box]` (40 s): paint geometry (zigzag, kink, side step at a chunk edge, off the
    carriageway, on a pavement, two lines on top of each other) and pavement over a carriageway. walk-on-road is mostly real
    junction islands that OSM ways cross (checked on the photo at Tulika / Endla): not a fix list on its own.
  - `python3 scripts/sweep/walk-photo.py` (after paint-photo): pavement triangles with confirmed road paint inside. Around
    Kristiine only 1: the pavements Martin sees in the wrong place are something else; ask him for a place.
  - `python3 scripts/sweep/bridge-check.py`: deck spans without piers (only stretches 3 m or more over the 5 m terrain, pier
    rows matched to the deck's segments within 15 m: a twin slab's rows stand off this way's line), free ends, kinks, steep
    decks. 10 Dec: 16 spans, 2 ends in the air; the ones looked at (Laagna overpass at 4000,-42, Pärnu mnt / Järvevana tee)
    were fine in the game: not a fix list yet. The paint geometry finds were small too (99 zigzag, 13 kink, 39 step places).
  - Tried and dropped: dropping every pavement triangle with two corners in a lane broke real junction islands into pieces.
  - Grey shards of paving under the asphalt (10 Dec 2026, Martin's pictures at the Kristiine start and Sõpruse pst): pavements,
    islands and footways lay on the shaped ground, the carriageway on its own heights, a few cm higher where the street is
    crowned or the ground dips. roads.js `topY`: raised pavements and base map footways / squares / islands within 2 m of a street
    are laid no lower than its highest raster cell; the raised pavements' slivers are split (to ~3 m) only where they would leave
    that surface by over 2.5 cm, the kerbs get a point every 3 m on bent edges; the in-lane drop of raised pavements is decided
    per joined piece by area (`dropT`), not per triangle (that left saw teeth). Street triangles +4 %, draw calls unchanged.
    Check: `python3 scripts/walls/probe.py "x,z" "$(sed 's/__X/x/;s/__Z/z/' scripts/sweep/paving-overlap.js)"` (points where
    asphalt lies over 2 cm above paving in a 120 m box; Kristiine start 101 -> 0). Left: where two carriageways meet at different
    heights (Sõpruse pst 42 / 44 points), a road data step, not the paving.
  - Paint inside junctions only where the photo shows it (10 Dec 2026, same pictures: lines run on into junctions at a slant):
    `FIX=1 python3 scripts/paint/paint-junction.py` (20 min): inside the map's junction boxes (`jb`, read as roads.js does:
    [ axes, ( yaw, a, b ) per axis, x, z, ... ]) and corner hulls (`jp`, first number the height) a stretch of line stays only
    where paint-photo's confirmed points lie within 4 m along it; dashes keep their phase, pieces are simplified to 1 cm.
    First run: 7 000 lines trimmed, 43 km of 1 135 km cut. Run paint-photo.py again first (it needs the packs' current line
    indices and writes .cache/sweep/paint-on.npy). `python3 scripts/sweep/paint-cross.py` counts lines crossing at a slant
    (2 on the whole map: the planner already prevents them).

## Robot 4 in the game: /?robot (11 Dec 2026)
- Martin: the cloud run of robot 4 (scripts/photo) had to fetch the map, a token and a browser every time and cost tokens; the
  finding now runs in a tab on his PC: `tallinn.racing/?robot`, signed in as a user named in `ROBOT_USERS` (wrangler.jsonc vars).
  src/robot.js (dynamic import, only with ?robot; telemetry off) = fetch + render + compare of scripts/photo in the page; keep the
  two in step. Worker: /api/robot/state, mly, img, shot, target; the Mapillary token is the worker secret `MAPILLARY_TOKEN`,
  never in the game. Results in D1 (robot_shots with the side by side JPEG in `pic`, robot_targets, robot_verdicts).
- The review reads D1 through the Cloudflare connector (queries in scripts/photo/README.md) and writes verdicts there;
  targets come from public/robot/targets.json (targets.py, rerun after a map rebuild or sweep).

## Map faults marked by hand (11 Dec 2026)
- Martin: while driving he marks broken spots himself, as input for fixing the map. Only accounts on the worker's
  `ROBOT_USERS` list (same as robot 4) see any of it: GET /api/dev/me says so (main.js `devCheck`, run from refreshAccount).
- In the game: key B (action `bug`, `dev: true` in controls.js: hidden on the controls page for everyone else; no pad button
  by default, bindable) or the pause menu's "Märgi kaardiviga" (#p-dev). `devOpen` renders a frame, keeps a 1280 px JPEG, the
  car (x, y, z, yaw) and the camera, pauses and shows the pause page #pv-dev: kind, severity 1..3, note (Ctrl+Enter saves).
- Tags and scope (Martin, 13 Dec 2026): any number of tags (`kinds` [ ... ], stored in `kind` as a comma list in DEV_KINDS
  order, none = 'muu') and the toggle #dv-wide = `wide` 1 (migrations/0011): look for the same fault over the whole map and fix
  its cause everywhere; `wide` 0 = fix this place only. /map/dev shows both and its own add form takes them too.
- Worker: POST /api/dev/mark (picture to R2 `devmarks/<id>.jpg`), GET /api/dev/marks, POST /api/dev/state, GET /api/dev/pic.
  D1 table `devmarks` (migrations/0010, also made on first use). States: uus -> parandamisel -> parandatud -> kontrollitud, or vale.
- The list: https://tallinn.racing/map/dev/ (map/dev/index.html + src/devmap.js, a second Vite input; no three.js): the
  marks on the Maa-amet photo map, filters, screenshot, state buttons, marks placed on the map (src 'kaart'), "Sõida sinna" =
  `/?goto=x,z,yaw` (main.js: the car starts there once the drive begins). `?id=<mark>` opens one.
- Working through them: read new rows with the Cloudflare D1 connector (`select * from devmarks where state = 'uus' order
  by sev desc, at`; honour `wide`), the picture through R2 or the page; set `parandamisel` while fixing and `parandatud` once live, Martin sets
  `kontrollitud`.

## Marks of 13 Dec 2026: what was fixed, what is open
- Fixed in the client (no map rebuild; commit 5caec87, live):
  - Tree in the road (`wide`): world.js `cullTrees` also drops a trunk within 0.8 m of a carriageway cell (`RING`).
  - Cars parked in the lane: parked.js `offLane`: nothing stands within half the width + 0.75 m of a kind 1 / 2 street's axis
    (service ways: only when the middle is on them); a kerbside car moves out by up to 1.2 m if that keeps it on flat asphalt,
    else it is left out. OSM's street-side parking strips lie on the carriageway the game draws (Kadriorg, 6.9 m streets).
  - Benches (`wide`): the map gives every bench yaw 0; roads.js buildProps turns a bench square to the nearest way within 14 m
    (a footpath wins over a street up to 3 m further off), facing it.
  - Unseen bump on the Pärnu mnt viaduct: tram deck pieces (w[ 10 ]) took the lidar's ballast height, 0.2..0.4 m over the road
    decks beside them. roads.js levels them to the nearest road decks of the chunk when the chunk loads.
  - Kristiine ramp: the map's own pieces of a malls.js ramp were never dropped (the test was by OSM way id, a piece's id is the
    map's number). Now by place: malls.js `replacedRampY`; a piece on a ramp whose heights are off (deck by 1 m, ground piece by
    3 m) goes, with its junction discs; streets ending there take the ramp's height. Rocca al Mare's map deck agrees and stays.
- Tools made that day (cloud session, not in the repo): the 10 cm orthophoto of one sheet downloads in 4 s
  (scripts/paint/fetch-ortho.sh OUT E N E+1 N+1), so a mark can be laid beside the real photo at once; the screenshots are
  readable without signing in at /api/r2/devmarks/<id>.jpg.
- Open, with what is known (project doc claude/kaardivead-dev.md has the list): Rohu tn rail viaduct missing; Endla viaduct bank;
  the zebra at (-2585, 2075) is twice the real length (the slip road's crossing is ~5 m, the game's 10.5 m: the stripes of a
  crossing are laid across the piece's full width, and the piece is as wide as the junction mouth); crooked / wrong lane lines.

## Kaardipatrull: every player marks faults, all on autopilot (14 Dec 2026)
- Martin: the fault marking is public and a game mode; nobody confirms anything by hand, spam is fine, load is throttled.
  Scope doc in the project: claude/kaardipatrull-skoop.md.
- Every signed-in player: B / pause "Märgi kaardiviga" (main.js devOpen; signed out = account prompt `askAccount('patrol')`).
  Quick tags (index.html #dv-kind, worker DEV_KINDS): post, auto, jooned, ulekaik, viadukt, hupe, tee, hangub, muu (hoone,
  objekt only on old rows). The "whole map" toggle is gone: `wide` is 1 by default, looking for the same fault over the whole
  map is part of every fix. Players' pictures are 960 px JPEG q 0.7 (ROBOT_USERS keep 1280 px).
- Worker (index.js, "Kaardipatrull" block): POST /api/dev/mark is for every signed-in player. Within 25 m of an open mark with a
  shared tag (not 'muu') it becomes a vote (devmark_votes) on that mark, no row, no picture. XP: 10 new, 5 vote, +100 to the
  first marker when 3 players stand behind it or it reaches 'parandatud' (devmarks.paid, paid once; the fixed case is paid
  lazily by GET /api/patrol/me, so setting the state straight in D1 is enough). Waiting XP sits in patrol_xp until /patrol/me
  hands it to the game's ledger (main.js patrolClaim, kind 'patrol', no boost).
- Boards: scores rows with car 'patrol', board 'patrol' and 'patrol.<district slug>', v adds up (worker patrolBoards). The
  client cannot post them (isScoreBoard covers 'patrol').
- Checks: GET /api/patrol/tasks lists 'parandatud' marks near the car the player did not mark or check; POST /api/patrol/check:
  20 XP; 3 yes = 'kontrollitud', 2 no = back to 'uus' (its checks are wiped for the next fix).
- Limits: 1 mark / 20 s and 60 a day a player, XP for the first 20 a day, checks XP 30 a day, 2 000 marks an hour over everyone
  (counters in table `rate`); ROBOT_USERS have none. GET /api/patrol/heat (50 m cells of open marks, per district open / to
  check) is computed at most once in 5 min per data centre (edge cache).
- The game: Sõida > tile "Kaardipatrull" (main.js openPatrol, kind colour 'patrol' red #e5484d): guide, heat map on the intro
  map, the districts with "Kontrolli" (drives to the nearest fixed mark there), board 'patrol'. "Alusta patrulli" = free roam
  with patrolOn: patrolTick fetches check tasks (every 600 m / minute) and says "press B" within 45 m; the form then asks
  "is it fixed?" first (#dv-task).
- Fix runs: read `state = 'uus'` rows as before; players' rows carry `uid` and `d` (district). Set 'parandatud' when live.
- No free text for players (Martin, 14 Dec 2026): the note field (#dv-notebox) shows only for ROBOT_USERS, and the worker
  drops a player's note.

## Kaardipatrull fixes: furniture in the lane (14 Dec 2026)
- Nothing but signal poles (type 2) and shelters stands in a street's lane. roads.js `laneDepth` (depth inside a kind 1 / 2
  way piece's drawn width), `onCarriage` (in a lane, or on flat unraised asphalt within 4 m of one: OSM islands and kerb
  edges the game draws as carriageway), `toKerb` (nearest clear point within 3.5 m, else null = left out). Used by
  buildProps (lamps, signs, bins, benches; fence / hedge panels more than 0.3 m into a lane go) and raceway.js `outOfLanes`
  (streetkit bollards, blocks, planters; roadsigns.json signs; island posts only when in a lane). Marks mxmd2rqm (Tabasalu),
  mxmboxgd, mxmbn35j (Vigursõit). Cost ~10 ms on the densest chunk, a few items moved and ~1 dropped per chunk.
- vabaduse.js: no granite bollards across Harju tänav's mouth, and `onHarju` (3.8 m of its axis) in `clearAt`: no benches,
  trees or posts on the street (mxme0xkb).
- Speed limit signs: the map signs each way leaving a fork 12 m in, so where a slip road parts from the main road two
  different limits stood side by side facing the same way (50 + 70 Laagna, 40 + 50, 50 + 90 Tallinn ring road). roads.js
  buildProps drops both signs of such a pair (types 23..29, different limits, within 8 m, facing within 60 deg): mxmes95e,
  mxmeqba9, mxm0mhpe. Proper fix at the next map build: prepare-extra signs a fork after the split, one per branch.
- (14 Dec 2026, 15:20 run, commit 89f088e) Retaining walls that hold nothing: roads.js drops an `rw` segment whose street and
  outside ground differ by under 0.3 m at both ends (~200 of 986 on the map; 1 m concrete walls across flat ground, e.g. the
  Järve keskus car park, the Vanasadam yard) and every `rw` in a harbour zone (the terrain outside was laid anew there).
  silja.js also drops 37525 / 37526 (the dropped upper ramp's foot). Junction discs / caps / hulls in a harbour flat zone take
  the quay's height (they hung 1..2 m over the gymkhana as black slabs). Open: the dip at x 1670..1720, z -712..-675 (mark
  mxm0xrcf): the map's street heights there are 0.0..0.5 (the roads dip under the terminal gallery), the flat zone ends at
  z -715 at 2.2 m, so there is a 2 m step. Either extend FLAT in build-harbour.py (rebuild harbour.json) or keep the dip and
  ramp the flat zone's edge.
- (14 Dec 2026, 16:14 run) Under a railway viaduct (src/structures-data.json, not `g`) the ground is level with the street:
  the map build cut the base map along the deck, so under the Endla / Tehnika bridge (-840, 954) the embankment's slope came
  down to the lane edge, lanes ran on it and cars stuck (mxjjixy4, mxn8x0ny). roads.js AM: the outline is a source like the
  base map's street polygons (AM 3, within 18 m of a street) but takes the nearest street's absolute height (`src` carried by
  the distance transform), not raw ground + offset. structures.js takes the abutment end walls down to underside - 5.9 m so
  they meet the lowered ground. Checked: drive-check, sweep tile, pictures at all railway viaducts with streets.
- Gymkhana lanes clear of the map's furniture (mxna6mbt: a street lamp of the Vanasadam yard stood, or lay knocked over, in the
  Sadama vigursõit lane): vigur.js `corridor`, vanasadam.js `sadamClear` and airport.js `gymClear` (6.5 m of the driving line)
  in main.js placeClear (props, streetkit, trees).
- (14 Dec 2026, 17:21 run) A ramp on an embankment that the base map merged with the ground street beside it (mxn6ui89,
  Haabersti, Paldiski mnt viaduct's SW ramp, way 16212): the flat base map's carriageway polygon held the ramp and the ground
  street 1140 in one, so prepare-extra moved the ramp's axis 4 m onto 1140 and made it 18.6 m wide; its retaining wall stood
  across 1140's lanes (drive-check: 55 blocked points). 1 m lidar: the ramp's top is 10 m wide, from 1 m off the old axis.
  roads.js `rampOffGround`: a ground car road (half width 6 m or more) whose band holds another ground car road 1.5 m or more
  below it for 3+ points is narrowed to 10 m and moved off the low street (near edge 1.2 m from its edge), easing in over 20 m
  from an end that meets another piece (the deck); its `rw` walls move to the new edges. A whole-map scan of the chunk files
  found this one case. After: 10 blocked points left, all within 8 m of the deck joint (the deck end keeps its place), no
  steps or holes. Open there: mxmcvlc9 (NE end, the twin decks "shifted"), lane line marks mxnawsov / mxnaxhm7, mxnax4i9.

## Shallow sea above water: green islands off the coast (Kaardipatrull, 14 Dec 2026)
- Mark mxn9y7uw (Maarjamäe, Pirita tee): green land showed through the sea. The terrain model marks the sea as -0.6 m, but
  in shallows and along lidar flight lines it kept the water surface or sea bed at 0.0..0.3 m, over the sea sheet (-0.14 m):
  islands and speckles all over the bay (5.5 km2 in all, also wedges in the Kopli basins).
- Fix without a map rebuild: `python3 scripts/sea/shallows.py` -> public/sea-shallows.json (terrain nodes at most 0.3 m joined
  to the marked sea through nodes of at most 0.3 m, runs per h_ tile). world.js `loadShallows` sets them to sea (-6 dm) in
  the raw and smoothed tiles as they load and in coarse.bin; harbour nodes still win. Run it again after a map build.

## Passage boxes that joined two houses (Kaardipatrull, 15 Dec 2026)
- Marks mxmdtm35, mxmdszql (Rataskaevu kaev / Dunkri): the ground floor of whole houses was gone over 27 m and 13 m, the cut's
  ceiling hung over an open square. Cause: makePassageBoxes joins parallel covered pieces up to 18 m apart into one box, so two
  footway passages through two different houses hollowed out everything between them.
- passages.js `splitPassages` (world.js, on the map's own boxes only): when the box's origin piece is a footway (half width up
  to 2.6 m) and there are 3 m+ of solid gap before a second piece at the far edge, the box becomes two (the origin piece, and a
  strip as wide + 1 m at the far edge). 11 of 457 boxes split. Proper fix at the next map build: merge only pieces whose edges
  are under ~3 m apart.
- Still open: the low block at the Rataskaevu curve (mxmdsju6, 157, -40) stands at the kerb, smaller than before.
- Regression fixed (mark mxp8mlu8, 15 Dec 2026, Martin: "kaubamaja alt ei saa läbi sõita, enne sai"): the Gonsiori underpass
  under Kaubamaja (box origin 919.86,143.14) has a footway as its origin piece and both carriageways in the "gap", so it was
  split and the building closed over the road. `KEEP_WHOLE` in passages.js keeps it whole; `node scripts/passages/check-split.mjs`
  lists every split box with car ways (kind 1..3) running along it in the gap (now none besides Kaubamaja); rerun after a map build.

## Benches on Raekoja plats; banks drawn as asphalt (Kaardipatrull, 15 Dec 2026)
- Mark mxmdubtp: OSM's benches on Raekoja plats (two on the open setts, three among the café terraces) are not there
  (orthophoto 2023, Martin). roads.js `OPEN_SQUARES` (rectangles, x 250..336, z -112..-44) drops benches (type 5) only;
  lamps and the rest stay. No whole-map rule: OSM's other benches could not be told from real ones without the photo.
- Open: mxm0nza3 (7664, 8497, road under a motorway bridge out of town): the dark grey wedges on the cutting's banks are
  ground class asphalt / paving (ETAK traffic area of the road on the embankment), not road meshes. A test that draws
  6 / 7 / 8 as lawn out of town where the raw terrain rises over 1 in 3 (2 m grid, in useClass) greened the lower banks,
  but the aprons beside the deck at embankment height stay. Not shipped (not checked elsewhere).

## Map health, check 1: the drawn surface against the lidar (15 Dec 2026)
- Why: the sweep's `clean` was 99.6 % (9 Dec) while Martin still saw a broken map. The sweep rolls only the centre lines of car
  roads on the physics surface; wedges, banks laid over a street, yards on a slope where a wall stands and misplaced decks are
  beside the line or only in the drawn meshes. The health score has to measure what the eye sees against a truth source.
- `python3 scripts/health/lidar-diff.py "x,z" [half=250]` (vite on :5173; 45 s for a 500 m box on 2 cores, lidar sheets cached in
  .cache/dsm, result in .cache/health). In the page (topo.js) every visible, unrotated mesh is rasterised from above on a 1 m
  grid: top height + material. Paved cells (asphalt, parking, paving, footway, kerb) are compared with the 1 m DSM:
  `above` = the game is 0.7 m+ over the highest lidar cell in 3 x 3 m, `below` = 1 m+ under a smooth lidar surface (trees, cars
  and roofs only ever make the lidar higher, so `below` needs a smooth 3 x 3). Clusters of 12 m2+ are finds.
- First runs: Ülemiste (1500, 1800) 11 finds, three of them on the Espak yard edge Martin marked (mxoilvoy, the left over noted
  in claude/kaardivead-dev.md); Haabersti (-5300, 1600) 13 finds, the biggest a 96 m2 piece of asphalt 7.5 m over the lidar by
  the viaduct (mark mxmcvlc9 "viadukt nihkes" is 80 m away); Laagna tee west end (3000, 300) 1 047 m2 of asphalt 1 m over the
  lidar at the median crossing of mark mxnlg9fx. About 72 % of paved cells lie within 0.3 m of the lidar in the first two.
  The finds are candidates: look at each (view.py, orthophoto) before fixing; roof car parks and anything built after the
  lidar flight will show up too.
- Plan and scope of the whole map agent: project doc claude/kaardiagent-skoop.md.
- Whole map (15 Dec 2026, evening): `python3 scripts/health/scan.py [N]` runs the same check over 500 m boxes in one browser
  (25 s a box on 2 cores, 1 853 boxes with car roads), boxes with the most bridge / tunnel road first, resumable; a box given
  as "x,z" is scanned again (do that after a fix). Results live in the repo: scripts/health/latest/boxes.json (per box: paved m2,
  share within 0.3 / 0.5 m, finds [ kind, m2, x, z, diff, material ]) and summary.json (`clean` = 1 - bad m2 / paved m2, `worst`).
  The lock for a fix: scan the touched boxes again, `bad` must not rise in any of them. Verdicts on finds (real / not a fault,
  with the reason) go to scripts/health/latest/verdicts.json keyed "x_z" so a later run does not judge them again.
  The nightly scheduled task "Tallinn Racing: öine kaardiskanner" runs it (replaced the night photo robot).
- 'roof' finds (15 Dec 2026, night run): a 'below' cluster over 2.5 m whose lidar cell lies on a stepless DSM patch closed by
  walls (scan.py `roof`) is a roof over drawn paving: a hall the game lacks or that was pulled down after the flight, a roof car
  park, a ship, the Vanasadam galleries. Kind 'roof', kept per box (`roof` m2) and left out of `bad` / `clean`; `scan.py roofs`
  marks stored finds without a browser. It misses roofs with several levels or a house beside: triage those by hand
  (verdicts.json has many). Triage helper idea: orthophoto + lidar side by side per find (fetch-ortho.sh, .cache/dsm).

## Steps the smoothed terrain washed out: terrain-crisp (18 Dec 2026)
- Everything lies on the 5 m terrain model smoothed over ~15 m (s_ tiles). At a wall, a sunk walk or the toe of a bank that made a
  ~30 m slope, and the yard or walk beside it stood 1..2 m off the lidar. The 5 m model itself (h_ tiles) is right there. About 417 of
  the map health finds (23 000 m2 over the 674 boxes scanned so far) had this cause.
- `scripts/terrain/crisp.py` + `scripts/terrain/zones.json` ([ x, z, radius, mode, cap, why ]) -> `public/terrain-crisp.json`, read by
  world.js `loadCrisp`: inside a zone the smoothed nodes go back to the model (20 m feather). Mode "lidar": the 1 m lidar's
  flat open ground instead, where the model keeps an old stockpile or a filled pit (port yard -3956,-1842; yard 942,480).
  Mode "low": the lowest lidar ground within 4 m, for a sunk walk narrower than two nodes (Maarjamäe); it made the foot of the
  retaining wall at -3518,-2734 worse, so look at the scan. `cap` = how far over the model such ground may lie (so a flat roof is not taken for ground).
- The walls.js correction is made for the smoothed terrain, so it is subtracted first; nodes within 8 m of a wall, rock
  cuttings and ports are left alone. Streets keep their own heights (walls/check.py: not one step changed at 20 places).
- Going on: `crisp.py find` lists what is left, `add N` takes the N worst, `build`; scan the touched boxes
  (HEALTH_OUT=<folder> for a trial) and set every zone whose find did not shrink to mode "off". First round: 47 of 52 stayed, 43 boxes went from about 22 300 to 13 000 m2 bad, none rose. It does not help
  where the street's own map height is off, or where the model has a newer building site's heap.
- The car park at 863,1172 was the street's own height (14802..14804, 0.4..1.4 m over the lidar): rows in scripts/levels/hill-rows.json.
- Second round the same night: 70 more finds tried, 49 stayed, 65 boxes 19 500 -> 15 900 m2. A heap the model still has came out sharper
  (quarry, 7747,354): in mode "model" a node the lidar surface is 0.6 m+ under takes the lidar ("raw" = without that).
- The quarry road at -7775,3205 (6367, 25407, 25408) ran 1.7 m over and under its own slope: rows in hill-rows.json (682 -> 108 m2).
  It showed up as a box that rose although nothing near it was touched: check such a box with the change switched off first.
- Third round (18 Dec, morning): 36 zones tried, 21 stayed, 20 boxes 15 369 -> about 7 000 m2. The biggest is the sewage works' drying
  fields at -2200,-3850 (mode "lidar", cap 0.5: the model keeps an old fill over flat beds), box -5_-8 8 168 -> 793. Sunk garage
  ramps beside walls.js walls (-3267,4583) do not move with any mode: their nodes are within 8 m of a wall.
- False lakes (18 Dec 2026): the 5 m model keeps building pits of the old survey below sea level, and the game fills everything under -0.35 m with
  water: a 10 000 m2 lake by the Seaplane Harbour (-228,-1689; lidar 3 m, grass on the photo), ponds at -9948,265 and -9045,-729. New mode "fill" in
  zones.json (= "lidar", allowed under sea level). The marked sea is exactly -0.6 m, so `h_` nodes at -0.8 m or lower are such pits: the whole map had five
  patches of 300 m2+, these three, one under a house (913,-869) and one that is sea (-5021,-2638).
- A box that comes back with `paved 0` did not load (seen once right after crisp.py build): scan it again, it is no result.

## The whole terrain stood 2.5 m too far north-east (map health scan, 18 Dec 2026, morning)
- Found at -631,-1589 (the bank of a raised street 2.5 m over the yards): against the 1 m lidar terrain every slope on the map fitted only when moved by (-2.5, +2.5).
  prepare-city.mjs rounds a 5 m pixel's centre, which lies half a cell off every node, up to the node north-east of it. On a 1:2 bank that is up to 1.7 m
  of height; "the model disagrees with the lidar" in older notes (walls, cuttings, crisp zones that did not help) was mostly this.
- Map-wide, without a map build: world.js `centre` takes each node as the mean of the four heights round it as a tile loads (the pixels past a tile's
  edges: `public/terrain-edges.bin`, 163 kB), before crisp and harbour nodes go on (those are written at true places). prepare-city.mjs does the
  same for the next build and says so in the manifest (`terrain.centred`), then the client leaves it alone.
- Scripts must read the terrain through `scripts/terrain/model.py` `tile( 'h' | 's', tx, ty )`, never public/city/h_ / s_ .bin: crisp.py, terr.py, hill-ways.py and
  tree-walls.py do. Still on the raw files: malls/build-malls.py, malls/drive-check.mjs, sweep/bridge-check.py, poi/build-poi.mjs, maarjamae/build.py, harbour/*.
- The walls.js correction is the lidar's own share (B - A in build-walls.py), so it fits better now without a rebuild: in eight 1 km sheets the ground more than
  0.5 m off the smoothed lidar went from 234 000 to 61 000 m2 (Ülemiste 27 000 -> 900, Laagna 30 800 -> 250; what is left is mostly pits and heaps changed since).
- The scan counts paved ground only, most of which lies at its street's own height, so it moved less: 80 boxes (24 worst, 56 at random) 39 621 -> 38 122 m2, 24 down, 13 up by at most
  42 m2 (finds round the 0.7 m limit). Where a box went up, a street or car park there took its height from the shifted terrain: run hill-ways.py again over the map.
- Crisp zones that "did not help" were tried again with the right model, and 40 more: the ones whose find did not shrink are "off" again.

## Map health, check 2: jumps on the lanes (18 Dec 2026)
- `python3 scripts/health/steps.py [N]` rolls every car way on the ground over the drawn driving surface (centre line and 0.9 m to both sides, 0.5 m steps) and keeps every place that
  jumps 15 cm+ in half a metre: scripts/health/latest/steps.json, 750 m squares, most road first, ~6..9 s a square, resumable (MINUTES=, STEPS_OUT= for a trial, "x,z" again after a
  fix, `list`). The lidar comparison cannot see these (its limit is 0.7 m). Chunk seams are left out. Kinds 1 and 2 first: service ways (kind 3) run into garages and over docks.
- The lock for a street fix: the squares it touches again with STEPS_OUT, no new place. To find which drawn piece makes a step, raycast down at both sides and look at the triangle.

## Map health, framework 2: D1, lane kilometres, one lease (19 Dec 2026)
- Why: the lidar scanner's `clean` stood at 99.6..99.8 % while Martin saw a broken city, two agent runs wrote the same score
  files in git and conflicted, and the per-box lidar lock blocked right fixes where the world was rebuilt after the survey.
  Martin convened the council (ChatGPT, Gemini, Grok, Claude; 18 Dec, Second Brain event 28) and said go. The whole plan, the
  detector specs and the run diary: project doc `claude/kaardiagent-skoop.md`, "Raamistik 2".
- **Results live in D1** (migrations/0018): `map_squares` (det, key "ix_iz", the detector's own JSON for that square),
  `map_verdicts` (key "x_z" of a place; the whole verdict as JSON in `why`), `map_score` (one row a day), `map_lease` (row 1),
  `map_kv` (the write key). `scripts/health/store.mjs pull | push | lease | release` moves them to and from
  `scripts/health/latest/*.json`, which the detectors read and write as before and which are **no longer tracked: never
  `git add` them**. Reading is public (GET /api/map/health?d=lidar|steps|lanes|holes|verdicts, GET /api/map/score). Writing
  is POST /api/map/health with the key that was made inside D1 and is read with the D1 connector
  (`select v from map_kv where k = 'key'`), kept in /home/claude/.mapkey, never in the repo.
- **One lease**: a run that will push map changes takes it first (`store.mjs lease <who> <what>`, exit 3 = held) and releases
  it at the end. A holder silent for 150 min has gone. The nightly measurer takes none: it pushes nothing.
- **The headline** (`node scripts/health/score.mjs`): jumps per 100 km of rolled lane inside the city, with the jump-free
  kilometres, the share of the city's car ways that was rolled, and the map's total car way kilometres. The unit is the 750 m
  square of steps.py / lanes.py (lanes.py's result wins). The city = squares nearest one of the eight district centres. A place
  with the verdict `not_a_fault` or `stale` does not count. What was not rolled is not counted as healthy. First number,
  19 Dec: 5.0 jumps / 100 km (120 places in 2 384 km, 98 % of the city's 2 429 km rolled by steps.py: ground level, the axis
  and 0.9 m either side only). The share of jump-free kilometres (99.87 %) is as blunt as `clean` was: never lead with it.
- **The gate** (`score.mjs --json > before.json` before a change, `score.mjs --gate before.json` after rolling the touched
  squares again): the map's car way kilometres have not shrunk (nobody fixes a jump by dropping the road), no square rolled both
  times has more places (`--allow key,key` with the reason in the commit), the jump-free kilometres have not fallen. **The lidar
  comparison (scan.py) is advice only**: it neither blocks nor passes a change.
- A square's `at` has the minute now (19 Dec 2026): with the day only, `store.mjs pull` took D1's older result of the same day over the one just rolled, and the public score went up by ten places for a minute.
- `stale`: a verdict for a place where the real world was rebuilt after the lidar flight (or the detector measures against
  something gone). Such a place is out of the lidar comparison and the score; every other check still applies to it.
- Every shipped cause leaves a test: a check in `scripts/health/invariants.mjs` (plain Node, in `npm test`) or, where only the
  browser can tell, the place in `scripts/health/golden.json`. First entries: the forks of 19 Dec 2026 (streets.md, src/forks.js).
- `python3 scripts/health/why.py OUT.json` groups the open jumps by what is drawn on each side of them: start a fixer run with it.
- **Detector 2, holes and pokes: `python3 scripts/health/holes.py [N | "x,z" ... | list]`** (19 Dec 2026, night; the counting is roll-holes.js, 0.2 s a square once its streets stand). It rasters the triangles the game has really built, streets and 5 m ground, on 0.5 m cells
  inside the car ways (0.4 m in from the edge) at the way's own level: `hole` nothing drawn, `bare` ground of no road class, `poke` ground over the asphalt, `lake` water in a pit of the terrain model. Between two carriageways (up to 14 m) only a hole with drawn surface
  within 2 m on both sides counts, and the narrow end of the opening between two bridges does not. Another module's floor is found with a ray and left out. Its count stands beside the headline (`extra.holes`) and in the gate, square by square.
  Recall: with the old code put back it finds the Pirita chequerboard, the Ülemiste slits and the false lake, and none of them today. Of its first 24 finds about half were plain to see, 3 lie under a deck or behind a house, 1 was a real lawn strip.
  Not in it: paving and walls over the asphalt (lanes.py feels those), the turns at junctions, tunnels. view.py with the car standing on the place hides it: look from 14..22 m.
- The first cause it found: the 5 m ground mesh stood over a street that runs in a hollow (green patches in the asphalt, 2668,372; -4883,1014; a sawtooth edge at -1562,-1091). roads.js `c.dip` did this only for blended forks; now for every street cell a metre inside
  the edge where the ground stands over the drawn asphalt. 15 squares 43 -> 25 places, none new.
- **The edges of the big roads out of town: `python3 scripts/health/edges.py [N | "x,z" ... | list]`** (20 Dec 2026; roll-edges.js). Martin handed it over the same day: lanes.py rolls only the wheel tracks. Lines 0.4 m inside the asphalt's
  edge and 0.6 / 1.5 m outside it on every kind-1 and 2 road out of town: `step` 0.15 m+ from one half metre to the next, `lip` 0.15 m+ within a quarter of a metre across. Recall: without the verge (`RECALL=1`) 102 places in
  Paldiski mnt's square -28125,11625, with it 0. It rolls only squares with big road out of town now. **First finds looked at (20 Dec 2026, afternoon; 15 squares, 133 km of edge, 899 places, 234 over 0.3 m)**: two causes were real and are fixed (walls and sunk ramps by Saku; the ground's own
  seams, src/rim-seeds.js), but half of the largest 12 are drops behind a parapet or a crash barrier no car gets to (13663,-1709; -7172,11025; 7633,8514). Before it goes to D1 and the gate it must leave out an edge with a rail, a parapet or a deck under it. (Rails, parapets and abutments are out since the same night; see streets.md, "An unseen pit beside the asphalt".)
- `python3 scripts/health/seams.py "x,z" ...` (20 Dec 2026): faces in the ground along the 250 m seams beside a street. Not in D1 either.
- Detectors still to build, in this order, specs in the project doc: 3 generator
  invariants, 4 near-coplanar surfaces (facade flicker, asphalt slivers), 5 the game's own motion log (nightly on Martin's RTX
  desktop and sampled from players), then street furniture clearance.

## A new map version also needs the 2D map rebuilt (19 Dec 2026)
- The minimap and the big map are drawn from public/map2d, cut from public/city: after a new map version run
  `python3 scripts/map2d/build.py` and commit public/map2d (map2d.md).
## West expansion: Keila, the coast to Paldiski, Laitse (19 Dec 2026; map 2026-12-19a)
Scope, Martin's decisions and what is still to do: project doc `claude/laane-laiendus-keila-paldiski-skoop.md`.
- **The area**: scripts/area.json is the old area with its west edge (points 1..9) replaced by the coast to Pakri, a south edge below
  Paldiski mnt and the whole Laitse block (E 516..531.8, N 6557..6574.5): 1 229 km2 against 525 (about 80 km2 of it sea in the bays).
  The old polygon stays as scripts/area-2026-12-05.json (the merge needs it); area-west.json is the same as area.json.
- **The frame** is a rectangle: E 500..562, N 6556..6606 (31 x 25 tiles). Tiles keep their numbers, the new ones are negative
  (tx -13.., ty -7..); the manifest's terrain has `tx0, ty0, nx, ny, coarseH` next to the old `e0, n0, tiles` (which stay 526000,
  6570000, 18). world.js sets `fe0, fn0` (the frame's corner) from them; coarse.bin, terrain-edges.bin and public/far cover the whole
  frame. Anything that loops over tiles goes from ( tx0, ty0 ), never from 0 to `tiles`.
- **The map was not rebuilt, the new area was added to it.** 2026-12-05a carries two weeks of hand fixes hung on its ways and chunks; a
  rebuild from today's OSM would move them. The new area is built by itself into another folder and laid over the old packs:
  ```
  export CITY_CACHE=<cache> CITY_OUT=<out> AREA_FILE=./area-west.json OSM_FILE=west.osm E_MAX=534000 FORCE_CITY=1
  python3 scripts/sea/export-sea.py <cache>/etak <cache>/sea-mask.bin
  CENTRED=0 TOWNS_ONLY="Harku_vald,Saue_vald,Keila_linn,Lääne-Harju_vald" node --max-old-space-size=6000 scripts/prepare-city.mjs   # 3 min
  ETAK_FRAME=499000,535000,6555000,6595000 python3 scripts/etak/export-etak.py <cache>/etak <cache>/etak.json
  E_MAX=534500 python3 scripts/bridges/fetch-dsm.py <cache>                                                                    # 4 min
  node --max-old-space-size=6000 scripts/prepare-extra.mjs && python3 scripts/ground/build-ground.py <cache> <out>            # 1 + 22 min
  node --max-old-space-size=6000 scripts/prepare-names.mjs
  python3 scripts/merge-city.py <old packed map> <out> public/city && node scripts/pack-city.mjs
  python3 scripts/terrain/model.py; python3 scripts/ground/fetch-ground.py; python3 scripts/far/build-far.py; python3 scripts/map2d/build.py
  ```
  merge-city.py: a 250 m chunk whose centre is inside the old polygon is the old one, any other the new build's. `CENTRED=0` keeps
  the heights as 2026-12-05a has them: 594 of the 648 old tiles come out byte for byte the same, the other 54 are the old frame's
  south row and west column, whose outermost node line held no data.
- **Never run prepare-extra with CITY_OUT and expect src/ untouched without checking**: it used to rewrite src/structures-data.json
  (the whole map's railway viaducts) from the added area's streets alone; it skips that now when CITY_OUT is set. The new area's own
  railway viaducts (Keila) are not in that file yet.
- **Sources**: bbbike's Tallinn extract ends at 24.444 E. Geofabrik and overpass-api.de cannot be reached from a cloud session;
  `https://overpass.openstreetmap.fr/api/interpreter` can: `[out:xml][timeout:600][maxsize:2000000000];(node(59.12,23.95,59.48,24.53);
  way(...);relation(...););(._;>;);out meta;` -> <cache>/west.osm (278 MB, 30 s; the scripts read plain XML through OSM_FILE).
  ETAK: `...andmetyyp=ETAK&dl=1&f=ETAK_Eesti_SHP_<transport|kolvikud|veekogud>.zip&page_id=609`. Ground images for new tiles come from
  the orthophoto TMS `https://tiles.maaamet.ee/tm/tms/1.0.0/foto@LEST/11/x/y.jpg` (500 m a tile, origin 40500 / 5993000, y from the south).
- **The sea** west of E 526 km is ETAK's (the 5 m model holds the water at 0.2..0.4 m there and the flood from 0.12 m stops at the
  bays); the first frame keeps the flood and sea-shallows.json.
- Checked: seams between old and new chunks 0 cells over 0.22 m (scripts/health/invariants.mjs; 12 before the 1 m surface model was
  read for the new bridges), npm test, pictures at Kristiine, Laagna, Vanasadam (unchanged) and Keila, Paldiski, Laitse, Keila-Joa.
- **Measured and odd, not looked into**: the first frame's ground images lie about 30 m (10 px) off the orthophoto tiles (three tiles
  compared; the new images sit right, checked on Keila's railway). Roofs in the old area may take a neighbour's colour.
- **Not there yet in the new area**: road paint, road signs and town signs, fuel stations' kits, the base-map footways, photo facades
  (never: Tallinn only), game modes. The lidar single trees have rectangular holes in Saue vald and stop at about N 6561.5, just north
  of LaitseRallyPark (forest there needs ETAK's woods); no 10 cm orthophoto on LaitseRallyPark's sheet (559520). Cliffs (Türisalu,
  Pakri) and Keila juga are the 5 m terrain's slopes.

### Map 2026-12-19b: the Pärnu mnt corner, the missing strip of streets (19 Dec 2026, evening)
- Martin: add the corner by Pärnu mnt so one can drive along the highway towards Pärnu. scripts/area-west.json and scripts/area.json: the point
  [531800,6574500] became [531800,6565000],[534000,6567500] (1 247 km2). Saku vald's buildings and trees came in with it.
- **Map 2026-12-19a had no streets in the strip E 530.2..531.8 km of the new area** (a stretch of Pärnu mnt by Kanama among them): the first OSM extract
  ended at lon 24.53. west.osm is now the box 59.12,23.95,59.48,24.63. Check the extract's east edge against the area before a build.
- Road paint for the new area: `OF=<10 cm photos> OUT=<folder> python3 scripts/paint/plan-paint.py 499000 6556000 535500 6594500` (alone on the machine:
  7 GB; a second heavy job beside it got a worker killed and the pool hung without a word), then `python3 scripts/paint/merge-paint.py <folder>`:
  as merge-city.py, a chunk inside the old area keeps its paint. 1 426 chunks, 745 packs in public/paint.
- Still not there: the west's own structures-data (Keila's railway viaducts), town signs, hand finish of Keila and Paldiski.

## Ground images of the first frame were 30..40 m off (19 Dec 2026, night)
- Martin's question about the side finding. Measured against OSM's streets (mean greyness of the photo under the road lines over
  shifts of ±16 px): the old images sat best at +14 px east, +10..14 px south (42 m, 30..42 m); the ones fetch-ground.py makes sit at 0.
  The 230 images of tiles 0..17 were fetched again (`python3 scripts/ground/fetch-ground.py <keys>`, 6 min); 214 changed. Only the roofs
  take their colour from them: in the old area a roof could take its neighbour's colour or the street's.

## West: viewpoints and the Paldiski mnt sprint (19 Dec 2026, night)
- Appended to src/poi-data.json by hand (not by build-poi.mjs: a rerun moves the 100 tokens and players' found keys go by index):
  views 20..23 Türisalu pank, Keila-Joa juga, Pakri tuletorn, Muraste vaateplatvorm (OSM viewpoint / lighthouse nodes, y = 1 m lidar
  + 1.6); sprint "Harku - Paldiski" (id sprint.8): Tallinn - Paldiski mnt westbound from E 529.8 km to the edge of Paldiski, 22.4 km
  as the crow flies, top speed on the open road.

## Harbour basins and shore water the terrain had as land: scripts/sea/basins.py (20 Dec 2026)
- The 5 m model (and the 1 m ground) is interpolated from quay to quay, and along flight lines it holds the waves: 151.6 ha of sea stood 0.4..2.5 m over the sheet of
  water and was drawn as lawn (Kopli 31 ha, Paljassaare and Noblessner 24 ha, the bay off Vääna). shallows.py only takes nodes up to 0.3 m.
- `python3 scripts/sea/shallows.py ; python3 scripts/sea/basins.py <folder with ETAK's E_201_meri_a.shp>` (ETAK_Eesti_SHP_veekogud.zip, 320 MB, 10 s) adds ETAK's sea
  inside the first frame to public/sea-shallows.json (the west has it from prepare-city). Then `scripts/terrain/model.py` (terrain-edges.bin) and `scripts/map2d/build.py` (5 min).
  ETAK's outline sits on the 2023 orthophoto's quays to a metre (looked at: sheets 591536..591541, 590541). Harbour zones of harbour.json and nodes beside a way on the ground stay.
- The bank from a quay down to the basin is one 5 m cell wide: world.js `quayPave` makes its lawn concrete where something paved is within 10 m, stones elsewhere. Its edge is
  still a 5 m sawtooth (Noblessner's pier); straight quay walls need what Vanasadam has (harbour.json, harbour.js).
- map2d/build.py gives some packs of the same size in another order on every run: commit only the packs the change touches.
- Seen, not touched: beyond the loaded chunks the sea is greener than over them (one sheet there, two over a chunk).
- **A viewpoint's light pillar stands where a car parks** (Kaardipatrull mxvkn6lh, 20 Dec 2026, Martin: "too valgusammas parkasse"): the four western ones were OSM's viewpoint nodes: on the cliff's edge, in the forest across the
  river from the falls, among trees behind the lighthouse yard, 23 m under the Muraste platform. Now in the car park / yard / turning place next to it; the last two numbers stay the point the camera looks at. Test: invariants.mjs 15.

## A small addition to the map without R2: scripts/city-add (Vasalemma, 20 Dec 2026)
- The play area grew by 29 km2 west of E 516 (scripts/area.json, area-west.json; the area before it: area-2026-12-19.json): Vasalemma, the road round Lemmaru to Lehola. The frame already held the terrain.
- **The map archive in R2 did not change.** What differs from it is one archive in git (scripts/city-add/vasalemma-2026-12-20.tgz, 4.8 MB, 117 files); scripts/city.json `add` names it with its
  sha256 and fetch-city.mjs lays it over the download. For small areas this saves an upload key and a 336 MB version. A next full map version must be packed from public/city WITH the additions, then `add` is emptied.
- Build: scripts/area-vasalemma.json (the strip and 1.6 km of overlap) as AREA_FILE, the commands of "West expansion" with `TOWNS_ONLY="Saue_vald,Lääne-Harju_vald" E_MAX=518500`, west.osm = the box 59.15,24.15,59.36,24.42. Then
  `OLD_AREA=area-2026-12-19.json KEEP_TERRAIN=1 IDS=50000 python3 scripts/merge-city.py <live map> <new build> public/city && node scripts/pack-city.mjs && python3 scripts/city-add/build.py <live map> <name>`;
  paint: plan-paint.py 513000 6560000 517250 6573500, `OLD_AREA=... merge-paint.py`; nav graph from today's OSM; map2d/build.py whole (a BOX run deletes the other packs), of its changes only the packs near the strip were kept.
- IDS: the strip's way numbers start at 50000 so they meet none of the west's (which start from 0 again and get WEST_ID in the game).
- prepare-extra.mjs read a small bridges.bin as Node's shared buffer pool ("Map maximum size exceeded", all streets skipped without an error code): it copies the file now. Grep its log for "skipped".

### Suurupi, the second addition (23 Dec 2026)
- Martin marked it on the big map: the coast between Vääna-Jõesuu and Muraste. +20 km2 (1 276 -> 1 295); before it: area-2026-12-20.json. Built with area-suurupi.json (a box, 1.6 km of
  overlap), `TOWNS_ONLY=Harku_vald E_MAX=529400`, then `OLD_AREA=area-2026-12-20.json KEEP_TERRAIN=1 IDS=60000 merge-city.py`, pack-city, `city-add/build.py <live map> suurupi-2026-12-23` (40 files, 2.3 MB).
  paint: plan-paint 517700 6588700 528700 6594200, merge-paint, check-zebras MAPPED=1; nav graph; cross-areas.mjs; map2d whole, only packs d 477..488 x 595..602, their m and o.bin kept. 26 squares rolled (steps.py): 0 steps.
- Several additions: `<live map>` is the map WITH the earlier ones; city.json `add` lays them on in order.
- When overpass.openstreetmap.fr answers 502: OSM's own `api/0.6/map?bbox=` in boxes of 0.04 x 0.027 degrees gives a small area (15 calls). Write it one element a line with `"/>` and no space before the slash: fetch-dsm.py and
  prepare-extra.mjs cut the lines by position. Single tags come from `https://postpass.geofabrik.de/api/interpreter` (SQL).
- geoportaal.maaruum.ee can leave a download hanging at 0 bytes and hand out broken orthophoto zips: start it again, run fetch-ortho.sh until no new sheet comes ("none" is sometimes only a refusal).
- Not there: place signs, road signs, the klint's vertical face (the 5 m terrain's slope), the two Suurupi lighthouses by hand.

## Detector 3, invariant 25: the terrain edges match the tiles (map health, 20 Dec 2026, night)
- `scripts/health/invariants.mjs` 25: world.js still moves every tile to its true place (`centre`), and public/terrain-edges.bin holds, for every tile of the manifest, the neighbours' h / s values along its east and north edge
  as the tiles are now (sampled every 8th node, all tiles, about 10 s). A map build or scripts/city-add that changes h_ / s_ tiles without `python3 scripts/terrain/model.py` fails here, before the whole terrain's seams go off.
  Recall: one tile's heights raised by 1 m -> 51 samples off, the test fails.
- Same run, looked at and not fixed (measured, no photo for the first): -5544,2165: the yard's real bank (1 m bare ground 10.0 -> 8.8 over 3 m) is drawn, but the ground mesh's dip (ground-dip.js, for the lower street) takes its top down
  0.85 m, and for 0.5 m past the drawn asphalt the street raster still carries the car over the drawn ground (the "unseen pit" in town is this). -4300,5465: lanes.py's 0.15 m is the street's 14 % grade plus two 3 cm kinks between the
  junction hull and the carriageway polygon; lanes.py compares heights 0.5 m apart without the grade, so on steep streets small kinks count as jumps.

## Houses over streets: scripts/health/houses.py, a candidate detector (21 Dec 2026, night)
- Detector 3's rule "a building's footprint does not cut a lane", as its own script on the packed map (no browser, about 4 min): ground car ways that run under a roof (pk_c triangles 2 m+ over their base) for 2 m+
  with open way on both sides, less the passages the map already cuts (extra.json `passages`, 640 boxes). 102 such cuts, 996 m of way; 54 000 m2 of carriageway under roofs in all, mostly indoor car parks and malls' decks (not counted as cuts).
- latest/houses.json keeps each cut's run (x, z, way height every metre), its width and the open way before and after it, so passage boxes can be made from it.
- Of 24 looked at in the game (from above, no street photos): most are real passages (arches into yards, service ways under a wing, the drive-through car wash -1482,3801) that the map builds as a solid house over the street, so a car meets a wall.
  These are OSM ways through a house without covered=yes / tunnel=building_passage. The fix would be the same passage boxes for them (src/passages.js), each needing a look, since a
  service way drawn through a house that is really solid would become a fake tunnel; not in store.mjs DETS or the gate until that exists and a known case can test its recall.

## Car ways through a solid house: house passages (21 Dec 2026)
- `python3 scripts/health/houses.py` (2 min) lists ground car ways that go 2 m+ under a roof and come out on its other side: the map built a solid house over real
  passages (arches into yards, roads under a wing, a car wash), the car drove into the wall. 102 cuts, 996 m of way.
- `python3 scripts/passages/house-cuts.py` turns every cut of 6 m+ into a passage box (src/passages.js format, 3.8 m headroom) in `src/house-passages.json`; world.js
  cuts them like extra.json's passages (mesh, photo walls, collision). Shorter cuts (corners, a way along a wall) are left. houses.py leaves these boxes out: 102 -> 51 cuts, 996 -> 158 m.
- passageCaps: a building wholly under the headroom (a low slab, a shed) gets no ceiling or walls any more (it hung in the air at -702,3881).
- Test: invariants.mjs 26, golden.json `house-passage-*`. Pictures before / after at 8 places; not driven through with physics. Not in DETS or the gate (no recall test yet).

## Detector 4, near-coplanar surfaces: scripts/health/flat.py (21 Dec 2026, morning)
- `python3 scripts/health/flat.py [N | "x,z" ... | list]` (the counting is roll-flat.js, about 15 s a 750 m square): every up-facing triangle of every visible mesh in the square (houses and instanced meshes out, the car out,
  the ground's road mask and the water's shore mask honoured) on 0.5 m cells; two surfaces of different materials within 3 cm over one cell are a pair. A place counts the cells where the other surface shows: where the pair
  CROSSES (each lies over the other somewhere in the place: draped on grids of different sizes) the smaller side, and cells within 3 mm with the SAME polygon offset (z-fighting at a distance; at 200 m a depth step is 8 mm).
  A layer that stays on one side (paint, a decal with its own offset) is not counted, nor materials drawn alike on purpose (asphalt and parking; the 5 m ground and walls.js' fine ground). `latest/flat.json`, det `flat` in
  store.mjs, `kattuvad pinnad` m2 in score.mjs; the gate refuses a square with more than 5 % + 2 m2 more (what loads first moves it a little).
- Recall: with cc2146c5's `under` off (roads.js `under0 = null && ...`) it finds both marks of that commit (mxlvrkho -2300,1612: 29 m2 paving / parking; mxnalfo3 -1387,463: 48 m2 walk / paving), with it on neither.
  No other Kaardipatrull mark describes a flicker, so the spec's five could not be had.
- First 20 finds looked at in pictures: 9 real (sett and asphalt blotches 989,35; 1926,-639; -1441,355; -2596,2208; asphalt blobs on the airport apron 3599,2149; gravel teeth in a lane -900,935; paving squares in a
  walk -2387,1540; 1669,-1418; an asphalt sliver in paving -3287,3240), 11 not seen (asphalt / parking before LOOK, kerb tops level with the street, paint, a fuel forecourt, a rail deck, three where the camera stood
  inside something). 14 squares: 2 638 places, 9 728 m2, a third of it cobble against asphalt.
- First cause, live: cobble had asphalt's offset (-0.5, -4); 2 600 of its 3 400 m2 lay within 3 mm. Cobble -0.5, -5 now (paving -5.5 still over it): 14 squares 9 728 -> 6 950 m2. invariants.mjs 27. Not seen in the
  headless pictures (no z-fighting there); the blotches those show are the crossing part, which stays: a sett crossing or street end laid on another grid than the asphalt under it.

## Viewpoints reviewed by hand: /map/dev/?kiht=views (23 Dec 2026)
- Martin: the points stand in random places and the flights look the wrong way or stick behind houses; he corrects them on the work map. The tab "Huvipunktid" (src/devviews.js) shows all 35 with today's
  flight; he drags the pillar, the camera and "vaatab siia", sets the heights, comments, marks ok / muuda / kustuta, adds new ones. Every change is a row in D1 `devviews` (id = index in poi-data.json `views`,
  or n<time> for a new one; d = JSON { st, x, z, a, m, cam, aim: [ x, z, h ] each, name, note }, h over the ground). The flight is a parabola in all three axes from `a` (start) through `m` at half way to `cam` (end), eased like `cine`; a row with `cam` alone is
  from before 23 Dec evening: its start and curve are today's flight's, carried along (devviews.js `path`). The button "Ehita muudatused" (Martin, 24 Dec 2026: no message to Claude needed) works every changed point out in full and
  stores it as the newest row of D1 `views_live` (POST /api/dev/publish); the game lays it over poi-data.json at its start (GET /api/views, never cached; src/view-flight.js `layViews`, `makeFlight`). **Keep the `devviews` rows**: they are
  the page's state, a point without a row falls back to the file at the next press. Undo a press: delete the newest `views_live` row. New points get index 48..63 for good (`ids`); a removed one stays in `views` with `off`:
  count with `viewsAll` / `viewsIn`, never `views.length`. Notes (`note`) are for Claude, the game never sees them. Test: scripts/views-test.mjs.
- The page draws the play area's border from scripts/area.json (dimmed outside), on both tabs; a new area shows by itself.
- Why most flights end wrong: main.js `cine` starts looking at the view's target but turns 1.9 rad (109 degrees) round the car, so its last and widest picture looks away from it; and for 17 of the points the target
  is only the Old Town, kilometres off. Players' found lists go by index: never delete or reorder rows of `views`, retire a point in place.
- Pictures: `python3 scripts/poi/flights.py OUT [index ...]` (vite on 5173) -> public/dev-views/<index>.webp. Remarks: src/devviews-data.json (by eye, from the pictures).
