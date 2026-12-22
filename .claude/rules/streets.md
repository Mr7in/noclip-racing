---
paths:
  - "src/roads.js"
  - "src/forks.js"
  - "src/area-grid.js"
  - "src/ribbons.js"
  - "scripts/prepare-extra.mjs"
  - "scripts/tar/**"
  - "scripts/etak/**"
  - "scripts/ground/build-ground.py"
  - "scripts/road-glitches.mjs"
---

# Streets, carriageways, drawn ground, junctions

## Streets: lanes, paint, surfaces (Nov 2026)
- Everything comes from the OpenStreetMap tags of each way (scripts/prepare-extra.mjs): `lanes`, `lanes:forward/backward`,
  `turn:lanes`, `lane_markings`, `surface`, traffic signal and crossing nodes. Do not invent paint: a street is painted
  only when `mark` says so (big streets yes; residential, living and service streets only when mapped so). The small
  streets of Lilleküla, Pääsküla, Nõmme are bare asphalt.
- A way narrows to its neighbour over a taper instead of ending in a square block (`r.tp`, piece index 11 in o_X_Y.json:
  mark, start along the way, way length, two tapers, solid-line flags). src/roads.js draws width and lane lines from it
  (`widthFn`, `roadPoints`, `laneLines`, `joinLines`). Stop lines are `d.sl`, lane arrows `d.ar`, joint caps `d.jc`.
- Surface codes under the tyres (roads.js `codeOf`, vehicle.js `GRIP` / `DRAG`): 0 grass off the roads, 1 asphalt,
  2 paving, 3 gravel, 4 setts, 5 sand or earth road, 6 grass track, 7 hard ground off the roads. 0 and 7 are read from
  the aerial photo with the same rule the ground shader draws by (world.js `classify`), so what looks like lawn is slippery.
  Code that asks "is this a street" must use `surface() % 7`.

## Carriageways inside Tallinn: the city's base map (Dec 2026)
- OSM gives centre lines only; widths used to be guessed (lanes x 3.4 m), half the real width on many streets. Inside Tallinn
  the city's base map land cover (gis.tallinn.ee `tar_maakate`: 36 carriageway, 35 footways, 47 yards and car parks, 45 squares
  and islands, kerb-exact) decides where a car road is and how wide: prepare-extra "carriageways where they really are" moves
  every ground point to the middle of the carriageway across it (two one-way ways on one carriageway split it at the middle,
  junction points by least squares) and gives each way its measured median width. Service roads are left as mapped.
- The same polygons are drawn as surfaces (areaList types: 4 carriageway, 5 asphalt footway, 6 paved footway, 0 asphalt yard,
  1 paved yard or square, 2 island); OSM footways lying on them are not drawn again. build-ground.py raises the base map's footways
  and islands instead of ETAK's guess (`sw` paved, `swa` asphalt, drawn as light asphalt). Outside Tallinn nothing changes.
- Data: `python3 scripts/tar/fetch-tar.py $CITY_CACHE/tar` (1 km squares, one request at a time: the server chokes on big
  queries, about 20 min) and `python3 scripts/tar/export-tar.py $CITY_CACHE/tar $CITY_CACHE/tar.json`.

## Drawn ground, pavements, fuel stations (Dec 2026)
- The ground is not the photo any more: scripts/ground/build-ground.py (after prepare-extra, before pack-city) writes into every
  o_X_Y.json `gc`, a class map (500 x 500 cells of 0.5 m, RGB PNG: main class, other class, main share; drawn 4 x finer and
  counted) from ETAK land cover (CITY_CACHE/etak.json, scripts/etak/export-etak.py) and OSM areas. src/world.js draws each class as
  a pattern in the ground shader (GROUND_GLSL, edges where the shares meet) and reads grip from it (CLASS_GRIP).
- Raised pavements and traffic islands, 4.5 cm (`RAISE`): `sw` in the chunk = ETAK traffic area minus the carriageways, car parks
  and greens. roads.js draws them with a kerb face and rasterises them (code 2, `c.up`); world.ground adds RAISE there.
- One road mapped as two one-way carriageways: asphalt and paint between them (area type 4, `ml`) where ETAK says road area.
  Junction caps are hulls of the arms (`jp`), not discs.
- Fuel station canopies: scripts/ground/fuel.py -> src/fuel-data.json, src/fuel.js (see "Car parks and fuel stations" below).
- Short covered streets (Tatari) are passages: the building is cut, the street stays on the ground.
- Map build order: fetch-dsm.py (once), prepare-extra, build-ground.py, pack-city (rm public/city/pk_o_* first). Road checks: `npm run roads:check`.

## Junctions, paint and street furniture (Dec 2026)
- Junction discs (`j`), corner hulls (`jp`) and zebra crossings stand where the carriageways really are (PX/PZ after the base map
  moved them), not at the OSM node. Junction boxes `jb` ([ axes, yaw..., x, z, ... ], listed in every chunk they touch): the area
  where the arms' carriageways overlap, corner by corner. roads.js stops lane lines, edge lines, median lines and kerbs there,
  tested where the line itself lies; a road running straight through a T or Y (one axis) keeps its lane lines.
- Pieces carry their way id (index 12, ghosts in `gi`): paint is not drawn where another carriageway that comes first covers it
  (bigger kind, then wider, then lower id when they lie on top of each other); kerbs not where another carriageway goes on.
- Lanes are at most 3.6 m (`laneW`, same in prepare-extra for arrows and stop lines) once W / lanes is over 3.9 m: the spare room
  stays unpainted at the kerb.
- Street furniture (`putProp` in prepare-extra) is never on a carriageway or junction cap: poles go to the kerb before the junction
  box (lights on a junction node: one on every car arm), anything still on a carriageway moves to the nearest free spot within
  12 m. `node scripts/prop-check.mjs` counts what stands on the drawn carriageway (left: lamps on painted medians).

## Big roads out of town: shoulders, not footways (12 Dec 2026)
- Robot 4 photos (Martin agreed): on motorway .. secondary roads outside the town (roads.js `inTown`: the convex hull of the town
  limit signs in src/signs-data.json + 120 m, as build-rails.py) the paved shoulder had come out as a footway on a kerb between
  the lanes and the rail. Three places, all in roads.js and only outside the town: `deckBody` lays the 1.1..3.4 m spare slab
  of a kind-1 deck as asphalt (a footway only where OSM maps one, `walkNear`); `sw` raised pavement pieces lying mostly within
  half width + 4 m of a kind-1 way are dropped (with the lane test, `onShoulder`); ground class paving (7) in that band is
  drawn as asphalt (6) in `useClass`. Inside the town nothing changed.
- Second pass (13 Dec 2026, robot 4's new photos): the deck part of the above never ran (`open` was set and never read),
  so every deck out of town kept its footway. Now it is read, and also for a kind-2 deck without a `sidewalk` tag (w[ 5 ]);
  a footway OSM maps beside the deck (`walkNear`) still makes one. Junction gores: beside a carriageway of a divided big
  road (kind 1, one way) a pavement piece mostly within half width + 10 m goes, and beside its slip roads (kind 2, one way,
  no sidewalk tag, within 80 m of such a carriageway) within half width + 4 m, both only when no footway / cycleway (kind
  4, 6) runs within 4 m of 15 % of the piece; the paving ground class there is asphalt by the same test. A two-way kind-1
  street keeps the 4 m rule only: the wider reach took the pavements of Viimsi's centre (checked before / after in pictures).

## Asphalt patches and tyre marks (5 Dec 2026, night)
<!-- This section was split by topic. Its other bullets are in .claude/rules/look.md, .claude/rules/performance.md. -->
- Martin: dark grey patches and rectangles on the asphalt made the game look broken. Found by tinting each street material in the
  running game and reading pixels from above: (1) car parks and yards (`mats.parking`) had a 10 % darker tint, which the tone curve
  turned into a third darker, so every yard, driveway and car park was a dark patch on the street; (2) the `wear` bands beside
  the lane lines ended square with every line and dash run: dark rectangles all over the big roads; (3) the ground shader's
  asphalt class was a touch lighter than the streets' asphalt. Now: one asphalt tone for carriageways, car parks, yards and
  the drawn ground (world.js class 6 is measured against roads.js: change one, measure the other), no wear bands. Asphalt
  footways (`walk`) stay lighter on purpose. Do not bring back tinted asphalt or square-ended wear bands: every tone step shows as a patch (the soft wheel tracks of
  11 Dec, `wearMat`, have no hard edge anywhere).
- Looking for such things: in the page, set a street material's colour (`__game.roads.mats.<name>.color`) to something loud, put
  the camera above (`scripts/bridges/view.py "top:x,z,size"`), compare. `gl.readPixels` on the canvas gives numbers.

## Kerbs inside the base map's carriageway (Kaardipatrull, 14 Dec 2026)
- Mark mxnax4i9 (Haabersti, Paldiski mnt at -4977, 1394): pale lines ran slanting across the lanes. They were not paint but
  the kerb strips of OSM way edges: the road is mapped as several one-way one-lane ways of the default 3.4 m inside a 30 m
  base map carriageway (type 4), so every way edge got a flat kerb strip on open asphalt.
- roads.js now builds `A4` (cells of base map type 4, bit 1; islands and footways types 2, 5, 6, bit 2) next to `AM`, and the
  way-edge kerb (and its pavement strip) is left out where 0.6 m and 1.5 m beyond the edge are type-4-only cells and not
  raised pavement (`roadOn` in keepK). The real kerb is the raised `sw` pavement's own kerb wall, which is unchanged.
  Outside Tallinn (no base map) nothing changes.
- Second case (Kaardipatrull mxnafgys, Kalaranna by Kultuurikatel 12,-567, 17 Dec 2026): way 327 is drawn 5.1 m inside a 7.4 m
  base map carriageway, so 0.6 m past its edge is still carriageway but 1.5 m past it is the base map's footway (type 5): the
  way's kerb and its pavement strip lay in the parking lane and showed as pale broken lines between the asphalt and the walk
  polygon. `roadOn` now also drops the edge when the 1.5 m sample is a base map footway / island (A4 bit 2) and the 0.6 m one is
  carriageway; kerb scraps under 3 m left between dropped stretches go too. Seen before / after at Telliskivi, Kesklinn,
  Mustamäe and Kadriorg (only scraps changed), the mark's camera (strips gone), npm test.

## Pedestrian streets lie level across (Kaardipatrull, 15 Dec 2026)
- Marks mxmdy6jx (Pikk jalg "viltu") and mxmdxdnu (its gate passage at Pikk tn: "viltu, ei saa läbi"). A footway piece (kind 4)
  has no heights, so it lay on the smoothed terrain: beside the Toompea wall Pikk jalg tipped 1..3 m across its 4 m (1 m lidar:
  level within 0.2 m) and in the gate passage stood 2 m over the real street, into the passage's ceiling.
- roads.js `pedLevels` (pass 1, after the footbridges): kind 4 pieces 3.5 m wide or more (OSM pedestrian streets; park paths
  are 2.4 m; 113 pieces on the map), joined end to end into chains, get a level profile: every 2 m the lowest of
  smoothAt + TC across the width, smoothed, humps above any chord over 15 m cut, eased onto a street already in LV[ 0 ] over
  30 m from where the chain leaves its cells (at most 14 % away from it). Written into LV[ 0 ] only where no other street
  is (nearest pedestrian axis wins), so the ground takes its shape and driveY stands on it. Pikk jalg after: level across,
  0.0..0.5 m off the lidar along (was 2.2 m in the passage).
- Street-side parking (Kaardipatrull mxnajun1, Telliskivi -641,-374, 15 Dec 2026): a pale slanted strip of pavement stood
  in the lane at the Telliskivi junction. It was the way's own pavement strip (w[ 5 ] side), drawn under the OSM street-side
  parking polygon (area type 3, 7.4 cm) along the street and showing in a 1.5 m gap where the parking ended before the corner
  footway. `A4` now counts type 3 as carriageway (no kerb between a lane and its parking lane), and when that test takes out
  more than half of a side, runs under 12 m left between the dropped stretches go too. Checked: top view at the mark before /
  after (strip gone), three other type 3 places before / after (only the kerb line along the parking went), npm test.

## Overlapping surfaces: the winner is drawn alone (Kaardipatrull, 16 Dec 2026)
- Marks mxlvrkho (-2300,1612, a shop's car park: dark blotches in the light paving) and mxnalfo3 (-1385,455, an island at the
  Kristiine junction, the same blotches). Two area pieces lay on top of each other: an OSM parking polygon (type 3, 7.4 cm,
  parking builder on a 4 m grid) over a base map paved yard (type 1, 7.3 cm, 2.4 m grid), and at Kristiine an asphalt footway
  (type 5) and an island (type 2) with one outline. Draped on grids of different sizes the two surfaces cross each other by a
  few cm, so a 1 cm lift or a polygon offset cannot pick a winner. Map-wide 1 384 pieces (631 type 3, 753 type 5), ~11 ha.
- roads.js area loop: `RANK` paving (1, 2, 6) > asphalt footway (5) > OSM parking (3); Builder.polygon's `under( x, z )` leaves
  out a lower piece's triangles lying wholly inside a higher one (4 samples) and splits the ones across its edge to ~1.3 m, so only
  a thin rim overlaps. Carriageway (4) and yards (0) are not touched. Triangles of walk / parking +3..17 % in the two places measured.
- Still at mxlvrkho: the stall lines of that car park (plan-parking read the photo as painted; the 2023 photo shows none).
- Same day, mark mxn52trx (Kristiine, -1362,1279, "hüpe"): a pale kerb and pavement strip ran between the lanes and a car park
  that lies flush with the street (photo: no kerb). The car park is a base map yard (type 0), which `A4` did not count. Now
  type 0 is carriageway for `roadOn` too: a way-edge kerb with a yard or car park right behind it (no footway, island or raised
  pavement) is left out. No step was ever measured there (bump probe 0.03 m); the strip was the only thing to see.

## Way heights re-read off the lidar (Kaardipatrull, 16 Dec 2026)
- Mark mxnlg9fx (player T2heke, 2908,258, Laagna tee's west end, the linnaring hairpin through the median crossover): a black
  1.2 m step at the edge of the crossover. The map gave the south carriageway (way 3972) heights up to 1.4 m over the road for
  150 m (x 2810..2950; 1 m lidar and the terrain agree, the north carriageway 11894 is right), and the median between them took
  the north wall's floor 15 m along (where the wall turns away at the cutting's mouth), so the crossover lay under both.
- src/way-levels.json (`python3 scripts/levels/way-levels.py <dsm dir>`, FIX = [ id, ax, az, bx, bz ] runs; p20 of the 1 m
  lidar 7 x 7 m round each way point, smoothed, the run's end points keep the map's height): roads.js `wayLevels` puts the
  profile on every piece and ghost of the way in every chunk (no chunk seams) and moves junction discs, caps and the cutting's
  floor (CUT rows) within 12 m that stood at the old level by the same amount. Once per chunk's data (`d.levelled`).
- Median in a cutting (`seedP 2`): between the carriageway straight across and this side's carriageway towards the wall, by
  distance (the wall's floor only when this side leaves the chunk). Medians elsewhere in the canal moved <= 0.24 m.
- Map-wide scan (way heights vs terrain h_*.bin, runs of 30 m+ off by 0.6 m+): 115 runs. Kept only streets floating over the
  ground where the 1 m lidar agrees with the terrain (no deck), no junction inside, the way's ends within 0.3 m: 1634 (Tabasalu)
  and 15438. Streets lying under the terrain are left alone: an underpass under an unmapped rail bridge looks the same
  (Rohu tn, mark mxjji28q: the street is ~8.5..9 m under three rail decks at 14.4 m, the map runs it over the tracks at 12.9 m).
- Checked: 1 m grid of world.height at the mark against the lidar (step 1.1 m -> 0.13 m, crossover within 0.15 m of both
  carriageways), walls/check.py at the mark and the scan places (same as before), pictures from the mark, npm test.
- (17 Dec 2026, mxn0bvhe) way-levels.py rows can come from the 5 m terrain model where pines cover the 1 m lidar: Pidu / Seljaku
  (3282, 17788, 17856, 981, 24992) by hand, 1-2-1 smoothed but for the junction point, so all arms meet at one height. walls/check.py
  there 8 -> 7 steps; the junction cap (`jp`) stays a 2 m flat plateau, 0.2 m above the steepest arm's edge (was 0.13).

## A car park ramp that climbed on the ground (map health scan, 17 Dec 2026)
- Find -1549,3987 (box -4_7, 223 m2 of parking 2.3 m over the lidar, Viking Motors by Tammsaare tee): the service way into the
  spiral ramp of the roof car park (21068's end, 31953, 23326, then the deck 23327) rose on the ground from 27.1 to 30.5 m over
  the 34 m before the deck, and the street shaping heaped a 3..4 m asphalt mound into the open lot. The 1 m lidar: the lot is
  flat at 26.2..26.6 up to the spiral's mouth (z ~3975).
- src/way-levels.json `rows` by hand for the three ways (way-levels.py `V_RAMP`): the lot's level to 3997, then 12..19 % up to the
  deck's first point (kept). Each way id needs its own FIX entry with `rows` (a list of ids with `rows` is not supported).
- Lock: -4_7 306 -> 176, -4_8 620 -> 620; drive-check -1549,3980,40: 0 blocked, 0 steps, 0 holes; walls/check.py the same steps
  as before (the two big ones on 23326 are the roll meeting the spiral building's roof, old), pictures before / after, npm test.

## A whole interchange the map laid under the lidar: Peetri (map health scan, 18 Dec 2026)
- Find 5894,6464 (box 11_12, with 5963,6363 and 6019,6429; out of town, the road under the Tartu mnt bridge at Peetri): the map
  laid the T junction west of the bridge, the roundabout east of it and all arms between 1.5..2.4 m under the 1 m lidar (smooth
  asphalt, the 2023 photo has the same layout at grade) and the road under the deck 1.3 m over it; the 5 m terrain round them agrees
  with the lidar, so it was the street shaping that dug the ground down. 18 ways in src/way-levels.json (way-levels.py
  `PEETRI_ROWS`, made by scripts/levels/junction-rows.py): lidar p20 7 x 7 m, 1-2-1 along each way, nodes shared by two of the ways raw
  (all arms meet at one height), under the deck (lidar - map > 3 m) straight between the portals, the change eased to 0 within
  30 m of a node shared with a way left alone and from 160 to 220 m out.
- Lock: 11_12 1855 -> 0, 12_12 1120 -> 41, 11_13 0 -> 0; walls/check.py 5950,6420 2 -> 0 steps; drive-check 5950,6420,160
  0 / 0 / 0 / 0; pictures; npm test. junction-rows.py (env SET, C, DECKWAY) is the tool for the next sunk junction.
- Same pattern at Rae (find 7589,8545, the road under the ring road east of Jüri tee, `RAE_ROWS`, 4 ways): the approaches
  1.2..1.9 m under the lidar, the road under the deck 1.2..1.4 m over it. Lock: 15_17 632 -> 0, 15_16 515 -> 0; walls/check.py
  7630,8520 38 -> 35 steps (the rest on service way 40159 at a truck park, old); drive-check 0 / 0 / 0 / 0. The map seems to put
  roads under motorway decks too high and dig their approaches: more such underpasses out of town are likely.
- Väo quarry (find 7440,197, `VAO_ROWS`): the haul road on the ridge between the pits lay 1..4.4 m under the lidar (no deck:
  the map simply dug it), with 1 m steps where its two ways part. junction-rows.py with DECKWAY='[]' and R=380,440 (the offset
  runs out only at the junction 350 m east). Lock: 14_0 1176 -> 111, 15_0 896 -> 130, 14_-1 68 -> 68; walls/check.py 7420,190
  11 -> 3 steps (the 1 m ones gone); drive-check 0; pictures (the road on the ridge, the quarry face below it, as on the photo).

## Ways the map drew narrower than the road: hand widths (Kaardipatrull, 16 Dec 2026)
- Marks mxlx1hmo and mxmd3nte (Tabasalu, Klooga mnt at -11200,890): "the right lane goes half as wide and then wide again".
  Outside Tallinn a way's width is OSM lanes x 3.3 m, and OSM tags `lanes=3` (a turn lane) on some pieces of this road and
  `lanes=2` on the pieces between, so the carriageway went 9.9 -> 6.6 -> 9.9 m with tapers. The 2023 photo: one ~10..11 m
  carriageway all along, a hatched median where there is no turn lane. ETAK's traffic area beside the narrow pieces came out
  as raised paving (`sw`) where the real lanes are.
- roads.js `WAY_WIDTHS` (hand list: id, width, the way's two ends): the way's pieces and ghosts (ghosts carry the half width) take
  the width, a neighbour's taper towards the old width at a listed end goes, and in the `sw` loop the pavement inside the new
  width is cut away (`wwClip`, triangles split to ~1 m), its kerb rings are drawn in runs outside it (`wwRing`) and a kerb runs
  along the new edge where the pavement goes on outside. Five ways (39914, 39913, 39912, 13313, 35274), x -11205..-10714.
  Lanes stay OSM's (2 lanes of 3.6 m, the spare room unpainted at the kerb).
- The same lanes 3-2-3 pattern is on ~30 more short ways (scan: a way under 120 m between two ways of one kind and one width
  1.5 m+ wider); many are real lane drops, so each needs the photo before it goes into the list.
- Checked: pictures from both marks' cameras before / after, top views of the three stretches, surface codes and heights across
  the road every 1 m (asphalt to +-4.9 m, no step), npm test.
- Same run, mark mxmd1h4i (Tabasalu, Klooga mnt at -10181,737, "the road goes narrow"): a stretch mapped as two one-way ways
  5..8 m apart (northbound 23665, 6.6 m; southbound 39908, 3.3 m, with 3.3 m tapers on the ways at its ends) with ground drawn
  as paving between them; the photo is one ~13 m carriageway with a flush hatched median. 39908 is in `WAY_WIDTHS` at 10 m (closes
  the gap; its outer edge ends 2..3 m past the real one, where the map had paving anyway) and in src/way-levels.json at the
  northbound way's heights (it lay up to 0.23 m under it; the lidar has both at one height): rows by hand in way-levels.py FIX,
  eased in over 12 m from its ends. Checked: material raycasts across every 4 m (asphalt edge to edge), heights across (<= 0.06 m
  per 0.5 m on the road), the mark's camera before / after, npm test.

## The car drives on what is drawn: pavements, medians, footways (16 Dec 2026)
- Martin: the car sank through every footway and median ("auto vajub läbi igalt poolt"); pavements are higher than the road
  and the car must drive up onto them. Measured headless (raycast from above vs world.ground, 1.3 m grid): at Kristiine
  (-1362,1279) the base map footways (walk) sank in 36 of 38 samples, paving 48 of 141, parking 55 of 860, by 5..20 cm; at
  Haabersti (-4977,1394) walk 479 of 497, asphalt 383 of 3 597. Causes: driveY took the street raster (LV[ 0 ]) under a raised
  pavement and ignored RAISE; raisedMask was only set on cells no street held; every other drawn surface (base map footways,
  squares, car parks, park paths, junction caps) lay on topY / heightSmooth plus its lift while the physics off the streets
  took the raw terrain 7 cm down.
- Now (roads.js, just before the meshes are made): every triangle of asphalt, parking, walk, paving, cobble, gravel, sand,
  turf and verge is rasterised into `c.upY`, the highest drawn top on a 0.5 m grid with a 12 m margin round the chunk (PM),
  so a pavement one chunk draws over its edge is found from the next. Faces steeper than 1 : 2 and triangles at a deck
  raster's level are left out (on a deck the deck raster serves; under it the street below). `paveIn` / `paveOne`: the
  sub-cell under the wheel (or one within 0.25 m) must be drawn; neighbours smooth it only within 3 cm, so a kerb stays a
  step. driveY returns max( street, drawn top ), or the drawn top off the streets; null as before where nothing is drawn.
  The base map's footways (5, 6) and islands (2) and the `sw` pavements over street cells now set raisedMask too.
- After: Kristiine sinks over 6 cm walk 0, parking 0, paving 4 (edges), asphalt 3; Haabersti walk 3, asphalt 1. A car pushed
  at 4 m/s at a 6.6 cm kerb (-1414,1296 -> 1302) climbs it and stays 0.6 m over the ground. Cost: ~13 ms per 20 000 triangles
  (node, this box), in the chunk's slices; 1.2 MB a chunk. Still sinking and not touched: the "?" meshes (bridges and
  structures outside R.mats) at Haabersti.

## The floor's last cell before a cutting wall (Kaardipatrull, 16 Dec 2026, afternoon)
- Mark mxq4qb02 (Martin, Ülemiste cutting at 1892,1603, "hüpe, tee"): grey asphalt wedges 1..1.5 m high along the foot of the
  cutting wall (x 1850..1890), and the car jumped on them (it drives on what is drawn since 9828564). In a floor cell (corr 2)
  next to a cell up on the rock, `visAdjAt( cut )` blended bilinearly with that cell 7 m higher, so the drape rose in the last
  half metre before the wall.
- Now: in a floor cell whose bilinear neighbours are not all floor, the drape blends only the floor cells' absolute levels
  (adj + smoothAt at each cell centre) and subtracts smoothAt at the point. Inside the floor nothing changes.
- Checked: the mark's camera before / after (wedges gone), driveY on every 0.25 m of floor vs the floor level: Ülemiste 584 points
  0.3 m+ over (max 1.03 m) -> 35 (max 0.38, the crude reference), Laagna Smuuli 94 -> 72, Ülemiste tunnel mouth 662 -> 477,
  mxn6or74's spot 53 -> 0; pictures at Laagna and the tunnel same as before; npm test.

## Junction hulls and joint caps lie on the streets (Kaardipatrull, 16 Dec 2026, evening)
- Mark mxoil9hq (Martin, 1243,1971, Depo's entrance on Peterburi tee, "hüpe"): walls/check.py found a 0.22 m step on way 23439 13 m
  from the mark. The junction hull (`jp`) was drawn flat at its node's level (h[ 0 ]) while the entrance climbs 5 % through the
  junction, so its edge stood 0.2 m over the street; since the car drives on what is drawn (9828564) that edge was a jump.
- roads.js: the hull's fan is cut into ~2 m triangles, every corner at the street raster's level (LV[ 0 ], bilinear, `rasY`)
  where that is within 1 m of the node (else the node's level: a street passing over or under); a hull reaches past its chunk
  (each hull is listed in one chunk only), so outside the raster a plane fitted to the raster inside the hull's box is used (not
  steeper than 10 %). Joint caps (`jc`) are draped the same way. Base map carriageway polygons (type 4) still drape on
  heightSmooth and keep a 0.13 m step at this mark's node (flat junction disc in heightSmooth): not touched.
- walls/check.py steps (> 12 cm along every car road), before -> after: 1243,1971 20 -> 11, Kristiine 20 -> 17, Haabersti 22 -> 15,
  Ülemiste 1892,1603 52 -> 23, vanalinn 300,-67 41 -> 22, Laagna west 2908,258 27 -> 17; none rose. Pictures at the mark and two
  junctions (no holes), npm test.

## A wide street's end lay level over the street it meets: kerbs across the lanes (map health steps, 18 Dec 2026)
- `python3 scripts/health/steps.py` (map-build.md "Map health, check 2") found 434 places in 99 squares where the surface the car drives on jumps 15 cm+ on a lane.
  Over half were one fault: a carriageway ribbon is level across at its axis' height, so where a 10..19 m wide street ends in a junction its far edge lay 5..10 m
  out over the street it meets, which has climbed or fallen 0.2..0.9 m by there (10.7,539.5; 1741,1577; 20,670; 2217,1064).
- roads.js: near a junction node and near a way's own ends the carriageway is laid on the street raster in ~2.5 m pieces across (`Builder.stripLaid`, `laid`), everywhere else it
  is the same two-corner strip. The raster is taken only within 0.25 m + 9 % of the distance from the axis (more is the bank or the wall beside the street: a 0.4 m step at
  -5392,1632 without that). Junction discs (`j`, drawn flat up to 10 m wide) are laid the same way (`layDisc`), and at the raster's ragged edge the nearest street cell counts.
- 18 squares: 230 -> 122 places, none new; ten health boxes unchanged; drive-check 0 steps; pictures; npm test. Left: raised pavements and islands across a way's axis (real
  kerbs), service ways (garage mouths, loading docks, car park decks), ramps with their own causes. A few ends of painted lines that were buried now show in junctions.

## Vehicles and tree crowns read into a street's height: humps on a straight road (18 Dec 2026)
- Find 669,1972: way 3691 climbed 0.7 m and came down again over 28 m beside lanes that are flat. The map build took way heights off the lidar surface model, so a bus, a row
  of cars or a crown over the lane became the road. `python3 scripts/levels/humps.py OUT.json` (WRITE=1) finds them map-wide without a browser: 0.25 m+ over the straight
  line between two points of the way 12..45 m apart, the 5 m bare ground without such a hump, the line's ends on that ground, and bare road on the 1 m lidar at the line's
  height within 6 m across. First run: 297 humps up to 1.4 m, 176 ways straightened (scripts/levels/hump-rows.json, merged into way-levels.json; way-levels.py reads it too).
- Left out: 56 that hold a junction (all arms must come down together: junction-rows.py), 58 where the lidar shows no bare road at that height ("rise?").
- Lock: the 14 biggest kind 1 / 2 places: 11 health boxes none rose (0_-2 218 -> 174), the share within 0.3 m not lower in any; steps.py 13 squares, no new step; four looked at on the photo
  (cars, a lorry, crowns), one in the game. The other ways are measured by the script only.
- Still open at 2472,1432 (way 7540 / 24371): the slip road's axis is 4 m north of the real one and 11.4 m wide (real ~7), so it lies under the carriageway beside it: geometry, not heights.

## Footways on another level: tunnels and footbridges (Kaardipatrull, 16 Dec 2026, night)
- Mark mxoik1n5 (Martin, Ülemiste roundabout 651,2017, "jooned, viadukt, tee"): four light bands ran across the ring's lanes.
  They were the base map's asphalt footways (type 5) of the four pedestrian tunnels under the ring: the city's base map draws
  every level, so a footway in a tunnel (or on a footbridge) lies on top of the carriageway polygon (type 4) it crosses.
- roads.js `otherLevelOf` (area loop): a footway piece (5, 6) whose outline crosses into a base map carriageway polygon that an
  OSM car way on the ground (kind 1..3, w[ 4 ] 0) runs through (axis and lines at +-0.45 / 0.85 of the half width) leaves out its
  part inside that polygon (Builder.polygon `under`, triangles split to ~1.3 m) and does not raise or code those cells (fillPoly
  `skip`). Map-wide list: `python3 scripts/paint/check-levels.py` (~440 pieces, ~4 000 m², most of them slivers that stay).
  Seen before / after: Ülemiste ring, Tartu mnt at 1105,2550, Paldiski mnt -5800,1369, Balti jaam tunnel -70,-360 (islands
  keep a sawtooth edge), 9973,70, a zebra at 484,1548; Laagna footbridges unchanged (the cutting already hid them).
- Not covered: where the base map's carriageway polygon has a notch for the footway (no overlap), e.g. 7587,-790: the band stays.

## Hand islands and lawns: a roundabout the map drew as one asphalt blob (Kaardipatrull, 17 Dec 2026)
- Mark mxmd0ep7 (Martin, Rannamõisa tee roundabout at -10069,552, "tee ringtee korda: jooned, ülekäigurajad, äärekivid, murualad"):
  the ring's five ways were 11.5..20.3 m wide (base map width where the arms flare in), their junction discs 10 m round and the
  junction hulls reached into the central island, so asphalt covered the island's edge; the south, east and west splitter islands
  were not drawn at all (the base map has holes there but no island polygon); the island's paved apron and its paved north-west
  side and notches were lawn or asphalt.
- src/hand-islands.json (new): `{ id, why, p: [ x, z, ... ] }` islands go into the data of the chunk holding their first point as
  base map islands (area type 2: light paving, raised 7 cm, driveable); `lawn: 1` entries make the ground class lawn inside
  (`handLawn`, after slopeLawn) and shrink any junction disc (`j`, `jc`) that reached into them. The base map's carriageway (type 4)
  is not drawn under any hand island (`handAt` as Builder.polygon's `under`), junction hull triangles go when a corner is on a lawn
  or all three are on an island. The ring's ways are in `WAY_WIDTHS` at 6 m (the base map draws the ring; wider they reach the lawn).
- Measured on the 2023 photo (10 cm) with the base map polygons laid over it: apron r 13.6..15.6 round (-10069.75, 553.0), the lawn
  is r 13.7 and 1.3 m inside the base map's island edge, the rest inside the apron is paving; splitter islands traced off the photo
  (east one = base map piece). Checked: top view against the photo, the mark's camera before / after, walls/check.py at the mark
  (11 steps before and after, all at the arms' entries, none new), npm test.

## Base map footways below the street: no street level for the ground (map health scan, 17 Dec 2026, evening)
- Find -285,2777 (box -1_5, 220 m2 of paving 1.8 m over the lidar, the yard south-east of the Kitseküla level crossing): the 5 m
  terrain under the raised crossing street is ~3 m low (19.5 under 22.5), so the street's ground offset is +3 m, and the base map
  polygons along the yard (the paved walk beside the siding, type 6; the walk along the building, type 5; an island, type 2) are
  ground sources within 6 / 18 m of a street (`AM`) and took that offset: the whole yard stood 1.8..2.6 m over the lidar (21.2,
  flat). The 2023 photo: a grass bank with stairs down from the pavement to the yard.
- roads.js `AM_SKIP` ([ x, z ] inside each polygon, hand list): those polygons are not AM sources, the ground under them keeps
  the 12 m blend from the street. After: the yard 20.7..21.0 (lidar 21.2), the bank 1.6 m over 6 m like the real one.
- Lock: -1_5 883 -> 682; walls/check.py -320,2785 22 -> 22 steps; pictures; npm test.

## Streets smoothed off their hill: the whole map (18 Dec 2026)
- Map health finds 6871,-7932 and 6414,-2692: the map build eased steep grades (~8 %), so on a short steep hill the street ran
  1..4 m over or under its own road, and the street shaping heaped or dug the ground with it. `python3 scripts/levels/hill-ways.py
  OUT.json` finds every ground run of 30 m+ that lies 0.7 m+ off BOTH the 5 m terrain model and the 1 m lidar, and writes the run and
  what joins it (shared nodes one height, eased over 30 m towards decks, railway viaducts, cuttings, `rw` walls, flat quays, ways
  already in way-levels.json). Result: `scripts/levels/hill-rows.json`, read by way-levels.py into src/way-levels.json.
  Runs it prints as `lidar differs` are roads newer (or older) than the flight: judge them on the photo. `SKIP` = left out by hand.
- roads.js `levelShift` tests each profile's box first (WLB): the list is long now.
- 69 runs tried, 102 ways kept: a run steeper than 1 : 5 afterwards is the bank beside the road, not the road, and is left out; `SKIP` /
  `HOLD` by hand. Check of 38 scanned boxes: bad 17 003 -> 10 979 m2, none up. Open: the 1 : 4 hill road 25692 in Viimsi (trees, the true
  grade is not readable), 863,1171 (grade 0.29), and the quarry edge road 28513 (walls.js shapes it again after way-levels).

## Streets smoothed off their hill, second run on the right terrain (18 Dec 2026, morning)
- hill-ways.py again once the terrain stood at its true place (map-build.md "The whole terrain stood 2.5 m too far north-east"): the model and the lidar now agree on 42 more runs
  (30 m+, 0.7..3.2 m off), 78 ways added to hill-rows.json. 36 boxes: -5_-7 338 -> 84, -21_1 258 -> 26, 14_-6 194 -> 0, 0_0 294 -> 157. Left out: 15196 (the car park beside it sank with it).

## Ways drawn beside their real place: way-moves (map health steps, 18 Dec 2026, afternoon)
- Where the map ran a street or ramp metres beside the real one, two streets at different levels lay over each other and the car met a step on its lane: 378,1071 (service ramp
  19766 over street 19765, 2.4 m), 2472,1432 (slip road 7540 under carriageway 12881, 0.6 m), -5482,1741 (Haabersti ramp 16212 over 16227, 0.8 m).
- `src/way-moves.json` ({ id, w?, why, p: [ [ old x, z, new x, z, level? ] ] }), roads.js `wayMoves` (before way-levels and rampOffGround): the listed vertices go to their new place in
  the way's pieces, its ghosts, joint caps and discs on them, `w` is the new width, and the way's `rw` walls (at the way's own level, within 2 m of its old edge) go with the edge.
  Read the new axis off the 2023 photo and the lidar's plateau side by side. Vertices at chunk edges are shared by two chunks: give both pieces the same row (one entry serves all).
- Not for a way with paint of its own far off: the paint pack stays where it was planned (it was read off the photo, so it fits the new axis better).
- Lock: steps.py 3 squares, the three steps gone, none over 18 cm new; boxes 0_2 141 -> 123, 4_2 187 -> 187, -11_3 142 -> 142; pictures before / after; npm test.

## Two ways drawn over each other at different heights: overlaps.py (map health steps, 18 Dec 2026, afternoon)
- Where a slip road, a turn lane or a second carriageway joins a road the two ribbons overlap for 20..100 m before the shared node, and the map gave each its own height: up to
  0.7 m of step along the lane (2068,8931; -9696,13864; 1460,1769). `python3 scripts/levels/overlaps.py OUT.json` (WRITE=1) finds every such pair on the map (nearly parallel, 1 m+ shared,
  0.15 m+ apart, no `rw` wall between) and solves their heights together (least squares over the vertices within 60 m: one height per shared node, a way the lidar shows as bare
  road holds, decks / tunnels / railway viaducts fixed). First run: 961 overlapping points in 131 places, 3 left; about 450 ways in scripts/levels/overlap-rows.json -> src/way-levels.json.
- `two levels` lines (over 0.9 m apart) are not evened out: one of the two is drawn beside its place (way-moves.json). `HOLD` = a way that keeps its height, `SKIP` = not looked at.
- Run it after hill-ways.py and humps.py: its rows start from theirs and replace them for the same way.
- Lock: steps.py on the 16 squares with the biggest ones 67 -> 52 places (two new of 0.16 m); 22 health boxes, none rose; two looked at in the game, the rest measured only. npm test.

## Paving on a hill lifted by the cell 2 m uphill (map health steps, 18 Dec 2026, night)
- Pavements and islands within 2 m of a street are laid no lower than its highest cell there (`topY`). On a 10..18 % street that cell lies 0.2..0.5 m over the spot, and where the paving crosses a
  lane (a yard's way over the footway, an island over a one way lane) the car met a step: most of the places left in steps.json. roads.js takes the street's own slope off now (a plane fitted to the 25
  cells) and keeps 6 cm of the old margin: with 2.5 cm, asphalt came through the paving as shards (1146,569). The 60 squares with the most steps: 270 -> 124 places, none new;
  6 health boxes none up; sweep/paving-overlap.js the same counts at 3 places; pictures; npm test.
- Same night: on a street's own cell `topY` counts only the cells that are one surface with it (within 8 cm + 13 % of the distance): where a lane meets a street 0.2..0.5 m higher, the paving over the lane
  took the street's level. The 45 squares with the most steps 131 -> 110, none new; -13_2 and -6_5 the same with and without it.

## Lanes sunk beside the road they belong to: rows by hand (map health steps, 18 Dec 2026, late evening)
- Motorway bus lanes 36073 (5082,5188) and 36069 (9259,10537) sagged 0.3 m under the carriageway they are part of (1 m bare ground: level with it), its edge lay in them as shards; 5005 ran 0.36 m under the edge of
  8455 in the junction at 2290,860; 1795 (-2437,3418) climbed 0.3 m over a row of parked cars. scripts/levels/hand-rows.json. A scan of every one-way lane beside a kind 1 road (way height less the bare
  ground, against its two ends) gave 15 runs over 0.2 m; the rest are within 0.26 m, under a bridge (3566) or outside the play area.
- steps.py: 0.36 -> gone, 0.31 -> gone, 0.33 -> 0.16; six boxes: none up against the same boxes scanned with the old code; npm test.
- Same list: 15978, the pier behind Linnahall (1319,-1262): the map let it dip to 1.1 m and end 0.6 m over the quay; now 2.5 m all along (1 m bare ground), down to the game's quay over the last 35 m. Box 2_-3 623 -> 587.

## Yard lanes off their own ground at a street's edge: lane-ends.py (map health steps, 18 Dec 2026, night)
- Of the 222 places left in steps.json a third were service ways (kind 3) whose height came off the surface model: a parked car, a hedge or a crown at the yard's gate stood in the lane as 0.15..0.5 m.
  `python3 scripts/levels/lane-ends.py OUT.json` (DTM = folder of scripts/walls/fetch-dtm.py, needs rasterio; WRITE=1) gives the kind 3 ways round every place of steps.json the 1 m bare ground,
  full within 8 m and gone at 22 m; streets and nodes on them hold, a place over 1 m off (garage, passage, ramp) is left out. Rows: scripts/levels/lane-rows.json -> src/way-levels.json.
- Then steps.py on the squares: a place that stays or makes a new one goes into scripts/levels/lane-off.json and the rows are made again from the way-levels.json BEFORE the first write.
  First run: 113 tried, 60 kept, 222 -> 156 places, none new; 13 health boxes none up (2250,750 475 -> 410, 8250,-1750 418 -> 277). Four looked at in the game, the rest measured only. npm test.
- What is left is mostly real kerbs of islands, raised paving across a lane's axis and garage mouths.

## Streets on the 1 m bare ground: bare-ways.py and even-ways.py (map health, 19 Dec 2026)
- hill-ways.py only took a street off the ground where the 5 m model AND the surface model agreed on 30 m+ and 0.7 m+. Against the 1 m bare ground (DTM, scripts/walls/fetch-dtm.py, 2.8 GB in
  .cache/dtm, 1 minute) 47 km of ground ways lie 0.6 m+ off it: parked cars and crowns read into the way, steep streets smoothed, carriageways side by side at two levels (Tartu mnt / Peterburi tee 2414,607: 0.7 m).
- `python3 scripts/levels/bare-ways.py OUT.json [x,z,R ...]` lists every run 0.45 m+ off for 12 m+ where the surface model shows open road (or trees) at the ground, and lays it and what joins it (and
  any way within 7 m) on the ground, eased over 20 m towards decks, walls, cuttings, quays and hand-made places. KIND=2 streets only, AREA=9000 the city, WRITE=1 adds the rows to bare-rows.json and
  src/way-levels.json. It prints `ramp?` (the surface model has a ramp or bank the ground model cut away: leave), `sunk` (a lane ending 0.9 m+ down = a garage ramp: src/garage-ramps.json), `steep`, `blocked`.
- `even-ways.py` after it: humps and dips of 0.25 m+ within a street whose ground runs on evenly (a bus at 1465,1780: 0.65 m; a car at -2643,3040: 0.7 m), junctions with all their arms. It keeps the level the
  street has as a whole. Rows even-rows.json. `bare-off.json` / `even-off.json` = places left out.
- Both `thin` their rows (2 cm): way-levels.json goes to every player. way-levels.py reads both files last.
- Not done: the same for streets outside the city (430 runs, 41 km, mostly 0.5..1 m low) and for service ways (KIND=3): run by area, steps.py and scan.py on what it touches.
- First run (the city's streets): 98 runs + 26 humps, about 330 ways. steps.py 91 squares: 38 -> 36 places; new ones 0.15..0.17 m where two streets that now lie within 3 cm of the bare ground fork on a cross slope
  (7513,-3769; 8134,-2094; 8240,-3423). 95 + 15 health boxes: 10 430 -> 8 979 m2, three up by 1..12 m2. Looked at 28 places on the photo with the numbers, the rest measured only. npm test.

- Service ways (KIND=3 AREA=9000, 20 Dec 2026, night): 228 ways, about 170 runs, 0.45..2.7 m off, now on the bare ground. 110 squares rolled (lanes.py), 34 also with holes.py: with the old code measured again in four of them 26 -> 23
  places, none new. Pictures at 5 places, the rest measured only. Eight runs made an edge and stand in `bare-off.json` (hand walls at Kopli's car park, lanes beside a building). 11 ways 0.5 m+ off are left as `steep`, 100 `blocked`.
  Two runs that met undid each other in one point (0.5 m dips): the one that goes further counts now; invariants.mjs 11 counts such kinks. By hand (`ground-rows.py`): 18726 (car park under Laagna tee's wall, 3 m too high), 38179, 27741.
- What looks like a lane off its ground and is not: 19766 / 19478 (400,1077: a ramp onto a parking deck the map ties to the lane under the house), 25078 (964,691: a lane off a terrace's edge). Both need a hand-made place.

## Streets lying over each other run into one surface: src/forks.js (map health steps, 19 Dec 2026, night)
- `python3 scripts/health/why.py OUT.json` says for every open place of steps.json which drawn surface is on top on each side, so places group by cause. Of 154 open jumps about 80 were one cause: a fork, slip
  lane or twin carriageway, where two ribbons lie over each other for 5..60 m, each level across at its own axis' height. On a cross slope the higher one's edge was a kerb of 0.15..0.35 m along the lanes of the lower.
- roads.js calls `blendForks` (forks.js) right after pass 1 has filled the street raster: a cell under two or more nearly parallel streets (under ~45 deg, under 1 m apart, no wall between) takes their weighted
  mean, each street's weight falling to nothing 0.6 m past its own edge. A way that comes back beside itself is cut in parts. `relax` then draws what is left between streets at an angle out to 1 : 5.5. The mask it
  returns (`FORK`, `c.fork`) makes `stripLaid` lay both ribbons on the raster in finer pieces. overlaps.py (one height per place in the data) is still right for a long overlap; this takes care of the cross slope.
- The base map's carriageway polygons are left out on such cells (`under4`: laid on coarse triangles they hid the paint), and the 5 m ground mesh goes down round them (`c.dip`, `dipAt`: a green blade came through at 2606,500).
- capY off the raster is a mean of the street cells within 3 m, not the nearest one (the hull in the wedge of a fork stood over the lower lane).
- Paving over a lane (48 more places): `topY` lies at most 6 cm over the street on the street's own cells, and Builder.polygon splits a paving / walk / parking triangle where its edge's middle is 4 cm off (`street`).
  Every edge is judged by itself, or the triangles on its two sides disagree and a crack opens. Do not pass `street` for the base map's carriageway (type 4): it made dark cracks all over it (-5487,1729).
- A way's own footway band (2.35 m) stops where it would lie on another street (`onStreet`).
- Tests: scripts/health/invariants.mjs (no edge between blended streets on the whole packed map), scripts/health/golden.json.

## Chunk seams: one surface from both sides (map health lanes, 19 Dec 2026, morning)
- After src/forks.js 20 of the 74 jumps left in the 54 squares with any lay on a 250 m chunk seam (1.8 % would by chance). Three causes, each chunk works by itself:
  `blendForks` knew nothing of the cells behind the seam (30 places, up to 0.67 m): it now works on the chunk with PAD = 6 cells round it, laid off the same streets and the neighbours' that reach in.
  A ribbon that runs on over the seam was laid at its axis' height there: `rasY` reads that apron (`RIM`). `driveY` held the last cell's height over the last half metre: `overSeam` runs over to the neighbour's.
- Test: invariants.mjs, no seam over 0.22 m on the whole packed map. Its chunk corners came from the streets' own extent (wrong: pieces run on past the seam); they come from the chunk's key now
  ( x = cx * 250 - 501500, z = 596000 - cy * 250 ).
- Haabersti viaduct's ramp 16212 and the lanes on both sides (way-moves.json): axis measured off the 1 m lidar every 6 m (edges -0.5 and 9.8 m from its north-west barrier), 36230 / 1140 run straight along the one
  barrier, 16227 along the other, instead of half under the ramp: six jumps of 0.2..1.4 m gone.
- bare-ways.py KIND=3 AREA=9000 (the city's service lanes on the 1 m bare ground): 309 ways, 195 runs, 0.45..2.7 m off. 44 ways are in (the ones whose ground the 5 m terrain also has); the other 265 were looked at in five places
  and looked right in four, but their squares are not rolled yet: run it again, leave out 21101 (a wall's end stands in the lane), roll, ship.
- **view.py: WAIT=12000 or more when a street's height changed.** The 5 m ground mesh is shaped to the streets a few seconds after they are in; before that a lane that went down lies hidden under the ground and looks like a fault.

## A deck's end under a street; what was tried for the drawn lips (map health lanes, 19 Dec 2026, late morning)
- `driveY` took the deck's raster before the street's even where the deck's round end dips under the street it runs into (4010,12: 0.85 m down; -2316,3312; nothing of it in the picture). The higher of the two
  counts now, up to 1.5 m over the deck (`overDeck`, road-profile.js; test in invariants.mjs).
- why.py looks at the place's own offset now (half the places lay outside its 0.9 m) and lists in `on` what driveY had to choose from (deck, street, drawn top, tunnel): a step only in `on` is not in the picture.
- NOT in, ready on branch `claude/drawn-plane`: the car on the drawn triangle's plane. `c.upY` holds one height per 0.5 m sub-cell and `paveOne` smooths it only with neighbours within 3 cm, so every street steeper than
  6 % is a staircase under the wheels. With the winning triangle's tilt kept per sub-cell (`c.upT`, Int8, +0.55 MB a chunk) the rms of the second difference at 0.1 m falls from 16.5 to 4.8 mm on streets of 6..10 % (100,-60)
  and from 25 to 14 mm over 10 %. A triangle steeper than 1 : 5.5 must keep its centre height (slivers run on stood 0.1 m too high). The gate refused it: 57 -> 58 places in 40 squares, because real edges of 0.14 m now
  read 0.15..0.17 (426,-622; 5804,-519; 5750,-421; 86,657; -0,984; -59,225). Ship it together with the next fix that takes the drawn lips away.
- Tried before the grid below and NOT the way: splitting the base map's carriageway triangles at the street's edge (by triangle, by edge, with normals set upright): every version left dark wedges.

## The base map's carriageway lies on a grid: src/area-grid.js, src/ribbons.js (map health lanes, 19 Dec 2026, noon)
- The carriageway polygon (type 4) was laid on triangles up to 6 m long. Beside a lower street they ran straight from the higher ground over its outer lane, 0.15..0.3 m over the ribbon (2242,915; 1927,1926;
  -4339,5368; 7168,-682). Splitting by edges makes fans of slivers with steep normals = dark wedges. Now `polygonOn` cuts the area by world cells of 5 m, 1.25 m where 5 m miss the surface by 4..6 cm, 0.63 m at a
  ribbon's edge, each along its diagonal. All pieces of a half cell lie in that half cell's plane, so slivers are harmless and neighbours agree. Edge nodes of a fine cell lie on the coarse neighbour's line.
- `ribbonMask`: cells wholly inside a street's own drawn ribbon get no polygon. Every sub-cell is asked (`fullMask`): between two ribbons a crack of a few tenths slips through any set of points, and round joints
  in the mask reached past a way's end: both left holes. Do not use the FORK mask there: blended cells reach past both ribbons (a hole at -5498,1740).
- `near`: a node within 0.9 m outside a ribbon lies at most 4 cm over the ribbon's edge, or the bank's slope starts on the lane (971,445).
- By a wall (cell edge crosses one, or 1.5 m range), a quay or in a cutting the old polygon() still lays it. Leaving the ribbon out of those wall pieces too made 4 new places at Laagna (7_-1, 3_0): do not.
- Cost: road asphalt +30 % triangles in the chunks round four junctions, up to +2.8 % of the frame on tier 0 at the gate's three places, no draw call more.
- **Hole test** for any change to what is drawn: compare, old server against new, the half metre cells inside type 4 areas where `c.upY` is NaN (36 chunks: 5 020 -> 5 039; nearly all are triangles steeper than 1 : 2 or under a
  deck, which upY leaves out). It found the three holes above that pictures showed as small light spots. The start of detector 2 (holes).
- Still open, other causes: ribbons' own lips at a fork or beside a wall (2747,1359: `capY` lifts an edge vertex 0.3 m; -1,543; 5750,-420) and paving over a lane (types 0, 1, 5, 6, about 15 places: the same grid could lay those).

## Other surfaces off the lanes: src/relay.js (map health lanes, 19 Dec 2026, afternoon)
- `scripts/health/why.py` sets `window.__dbg` and names, for both sides of a step, the build step and triangle that lies on top there (`src`: `paving:area6 [corners]`, `asphalt:cap`, `asphalt:way8575`; roads.js `TAG`,
  `c.upS`, nothing of it runs without `__dbg`). Start there: of 54 places 16 were one street's own ribbon, the rest eight different layers whose triangle came from higher ground over the lane.
- `offLane` (roads.js) after a yard, car park, footway, island, raised pavement or path strip is laid: `lips()` looks for a triangle 0.1 m+ over the street inside its drawn asphalt; the triangles within 4 m of such a place
  are taken back and laid on the grid of area-grid.js (`reach`: cells beside a ribbon are fine too, or their coarse neighbour kept the node beside the lane high). Only there: all of a chunk's pavements on the grid were a third more
  triangles. What hangs together with a piece by a wall stays as it was: cut there it showed dark shards (1228,-165).
- The base map's carriageway (type 4) keeps its own grid: laid lower beside the ribbon (`onLane`, `reach`) the lawn came through it (2674,373). In a rock cutting only the floor sheet is laid again (3317,137): the
  carriageway there laid again opened light gaps (5780,-405).
- `topY` reads the streets 6 m over the chunk's seam (`cellY`, forks.js RIM): paving on the two sides of a seam lay 0.15 m apart (-227,1000; -4748,1250; -299,2750). `rasY` and `sample` do not blend two levels more than 1 m apart: a street 4 m up the
  wall beside a lane lifted the lane's edge (2747,1359) and the car (7633,8516: 2 m up beside a bridge's abutment; driveY takes the lowest cell there). Joint caps lie on the cells beside them, not at their own level (7644,8510).
- The car on the triangle's plane (branch `claude/drawn-plane`) was tried on top of this: still more places than without (426,-622; 5750,-421; 5804,-519; 5357,-440). Not in. They are real 0.14 m edges: take those away first.
- Checked with a count of holes (cells of streets and areas with nothing drawn) and pokes (ground mesh over the drawn top) in 16 chunks, old server against new: no more of either.
- Open: ribbons of two streets at different heights side by side (400,1077; 355,1077; 1109,344; 8567,-1731; 1092,506), carriageway by a wall (-5475,1714; 4783,-315), yards by a wall (5614,-2; 879,1154), a deck's seam (95,2000).

## No kerb on country roads (Martin, 19 Dec 2026, evening)
- Martin: Haapsalu mnt and the roads to Keila had a kerb the whole way; out of town there is none, "where there is a kerb and where
  not is essential". roads.js (kerbs and tagged pavements, `keepK`): outside the town (`inTown`, the Tallinn signs' hull + 120 m) a
  side of a way keeps its kerb only where OSM tags a sidewalk on that side, or where a footway or cycleway of the same chunk
  (`walkBy`, kinds 4 and 6) runs within 3.2 m of a point 3 m off the edge. Elsewhere the asphalt ends on the ground (the ground
  image is the orthophoto: the gravel shoulder is in it). Inside the hull nothing changed.
- The pale kerb had stood in for the edge line on roads with no 10 cm photo: plan-paint.py now plans every kind-1 way (primary,
  secondary) out of town as a highway (mark 2: edge lines 0.3 m in, 3 / 12 m dashes) where it computes lanes; the photo still decides
  where there is one. West box re-planned and merged (merge-paint.py). Not done: fix-crossings.py over the west packs (needs osm.pkl).
- Checked in pictures: Haapsalu mnt, Tallinn - Paldiski, Tallinna ringtee, Keila, Saue, Paldiski, Viimsi, Haabneeme, Maardu
  (streets with a mapped pavement keep their kerb on that side).

## Two builds, one number: way-ids.js; tram beds over a chunk seam: tram-decks.js (map health, 19 Dec 2026, night)
- The west (map 2026-12-19a on) was built by itself and numbers its ways from 0 again: 6 404 ids named two ways, so a hand list by id could hit a way 20 km from its place (WAY_WIDTHS 11036 made a yard lane at
  -9928,12748 7.5 m wide, DROP_WAYS 16487 took a lane at -7610,16002 out). `wayIds` gives every way and ghost of a west chunk id + 1e6 as the chunk is loaded, before any list is asked; detectors report those numbers.
  A chunk is the west's when its centre is outside scripts/area-2026-12-05.json and west of E 534.75 km. Never write such an id into a list. Test: invariants.mjs 2b (no id names two ways).
- Tram beds on bridges are laid level with the carriageways beside them, but the neighbours' pieces that reach in over the seam (`d.g`) kept the lidar's height: 0.31 m across the lanes of the Pärnu mnt viaduct (95,2000). `levelTram`
  does both and counts the neighbours' carriageways too. Test: invariants.mjs 2c (22 points over a seam, none at two heights).
- A mark to come back to: -2262,4266 is a real open lane 3 m down beside the street, from the mouth at -2278,4282 (25.2) to 22.4 at -2240,4253 and up again at -2200,4220; its heights are right (34704, 14213), what is missing is the retaining wall
  between it and street 12791 (top 25.2), so forks.js runs the two into one. Wants a line in hand-walls.json. -7803,-1382: way 17980 is the garage door's stub inside a house; walls.js read the house's edge as a wall and moved its first point. (Fixed 20 Dec 2026: 17980 / 17981 on the lidar's court level, 2.6..3.1 m, by hand-rows.json, and their points out of src/wall-streets.json. They stay out on a rerun of off-streets.py: their own height is right now.)

## Dark wedges on level asphalt; open ground between walled streets: src/flat-normals.js, src/ground-gaps.js (map health holes, 19 Dec 2026, late night)
- **The dark wedges were never a height fault**: a triangle of the base map's carriageway that hangs over an embankment's edge (8 m down) shares corners with the level ones, and `computeVertexNormals` gave those
  corners its slope. `normalsOf` takes a corner's normal from the flat triangles (under 20 degrees) alone where it has any; used for every laid surface (`LAID`). Earlier fixes near walls were dropped because of such
  wedges (see "NOT the way" and "Tried before the grid" above): they can be tried again now.
- **Pits and slits**: under a walled street (`corr` 1) the ground mesh lies at the walls' foot, so wherever the base map has no polygon between two carriageways, or its polygon hangs down there, one looked metres down.
  `groundGaps` runs after `c.upY`: a half metre cell with nothing drawn (or only a surface 0.5 m+ under its street), with drawn surfaces on two opposite sides at one level (12 m each way inside `corr`, 4.5 m outside it),
  and the ground 0.3 m+ under them gets asphalt at their level, one cell on under its neighbours, and enters `c.upY`, so the car stands on it. Not on decks, tunnels, pits, water, by walls.js walls or at another module's place.
  A deck counts as a side only inside `corr`: the opening between two bridges stays open.
- Found: the 3 m pit at the south end of Pärnu mnt viaduct (57,2150), the hole in Peterburi tee (2515,1415), 2823,1327; 4242,-55; 4778,-266; 5471,-357. Count 41 -> 35 (9 gone, 3 new); the new ones at 57,2141 are the deck's seam (2..5 m2, places that only
  count now because the pit round them is closed). Cost 0 triangles at the perf gate's places, up to 2 600 in the chunks at Laagna. Open: tram rails stop at that viaduct's south end; holes by walls.js walls (-4582,4575; -1010,3754; 7852,-2987).
- holes.py / lanes.py: a place can come and go with the order in which the squares were loaded (6141,-498; 5500,-347). Roll the old code in the same order (git worktree, vite on 5174, `URL=`) before calling it new.

## No laid surface over a lane, whatever layer and also by a wall: src/lane-cap.js (map health lanes, 20 Dec 2026, night)
- area-grid.js and relay.js leave everything beside a wall as it was, and each looks at one layer. Now, with all layers laid, the pass that makes `c.upY` notes the half metre cells where any surface stands 6 cm+ over its own lift on a car
  street's drawn asphalt (`overLane`); `ceiling` puts the street's level over the lanes there, rising 1 : 2.5 for 2 m outside them, and `capUnder` brings the surfaces under it. A triangle is cut only where the ceiling bends it, at the middle of an
  edge, each edge judged by itself (no crack); corners that came down get a nearly upright normal (`upright`, flat-normals.js; keep the sign: some layers are wound to look down and turned black). Then those cells of `c.upY` are made again.
- It works on the raster with its 6 m apron (`cellP`, the neighbours' ways from `d.g`): a surface a chunk draws over its edge lies on the next one's lane. Where the two chunks disagree on the lane's level (`rimFits`) each keeps to its own side.
  Not under decks, not for a surface 0.95 m+ up (a wall's top), not where the street's own level falls off a ledge of 0.3 m (`LEDGE`: the high side bent down into the lane, -950,72).
- `ribbonMask( ..., round )`: whole joints at bends; without it the outside of every bend was no lane (826,1161; 1109,344).
- 30 squares with open places 44 -> 23, none new; 12 clean squares with many lanes stay clean; holes.py 12 squares the same; +94 triangles of 930 000 at the perf gate's Ülemiste. perf/gate.py there gives 250 or 317 calls for one and the same build,
  by what has finished loading: measure twice before believing an OVER.
- Open: the two chunks' own street levels differ at a seam (5500,-347: 37.40 / 37.75; -4500,2532; both 0.3 m, both worse than before by 0.07..0.16 since no car park hides the edge now): walls.js corrects each chunk by itself. Streets whose own raster is
  a ledge: 400,1077; 355,1077; 7371,-2153; 8567,-1731; 1092,506; -88,82; -2262,4266.

## The ground stays under a street to its kerb: src/ground-dip.js (map health holes, 20 Dec 2026, morning)
- Along the uphill edge of any street on a slope the lawn lay over the asphalt and ate the kerb in waves (4096,-1503; -4421,5371; 5497,-7430), up to 1.4 m at a wall's end (6131,-498; -1152,7645): the 5 m ground mesh runs straight from
  a node on the bank to one beside the street. `c.dip` looked only at cells a metre inside the edge and up to 0.8 m, and took the whole error off all four nodes of the square.
- `groundDip` looks at the edge too (0.4 m past the last cell's middle) and up to 1.6 m, and takes it off the nodes that stand over the street, by their share, no further than the street's level; nodes 5 m+ up are a wall's top and go down 0.8 m
  at most (a pit opened at 5975,-437 without that). In the hilly square at 5971,-429 the nodes moved by 0.6..1 m went from 329 to 17.
- A node on a chunk seam takes its height from the chunk east / north of it: `dipAt` takes the most either side asks, and the neighbours' cells by the seam are gone through again when a chunk comes in.
- The car stands on the drawn bank there (`dipGround`, world.js ground). Trees and props still stand at the old height (up to about 30 nodes a 750 m square on hills go down 0.5 m+).
- holes.py on some 70 squares (most with an earlier cut of it, 11 with the last one): 36 -> 22 places, none new. Left: 5971,-429 and 5479,-393, both by a wall. Pictures before / after at about 12 places. Test: invariants.mjs 12, golden.json.
- hand-islands.json `laagna-bank`: the base map's carriageway reached past the street and climbed the bank there. A pale upright strip of kerb at 6146,-499 is left.
- Same run: the ramp at -1150,7630 (way 7916) was 13.8 m wide on the map (photo 9.5), 1.4 m west of the real one and up to 1.2 m too high: way-moves.json with levels off the 1 m lidar. 12869 / 9519 at -1506,7841 up 0.19 m (hand-rows.json, only the two
  vertices: ground-rows.py with FIX wrote a kilometre of rows and left the shared node at two heights).
- Tried, not in: lane-cap.js's lane mask a quarter of a metre wider. It took three lips away (5496,-359; 2682,366; -1500,7836) and made four new ones of 0.15..0.16 m (6862,-2179; 6819,-2157; 27,1075; -8479,2742).

## The asphalt's edge on the drawn ground is straight: src/class-cells.js (Kaardipatrull mxvkiz0t, 20 Dec 2026)
- Martin's mark at -8837,5044 (Harku): "tee piirjooned on sakilised". Along every big road out of town the shoulder is ETAK's traffic area (class 7) that `useClass` turns into asphalt (6), and it looked at the cell's MAIN class
  only: a cell of 69 % meadow and 31 % paving kept its paving, so the shader (it draws the edge where the shares meet) got 0.27 m teeth every metre or two. The reach's own outer edge (asphalt against the paving beyond it) was cut cell by cell too.
- A class changed in the client goes through `moveShare` (from one class to another, by how much of the cell the edge leaves inside: `cellCover`) or `coverCell` + `areaCover` (an area, whatever was there: hand lawns, dropped footways). Never write rgba by hand.
- `straighten` averages the shares round every edge between two classes over 3 x 3 cells before the texture is made: a cell's share stops at 0 and 1 half a cell off the edge, which bowed every askew edge by up to 0.1 m; now
  1..4 cm. Some 7 ms a chunk, once, as the class map arrives, in ten slices (`straightenSteps`). `arr` (grip) is untouched. harbourPave and quayPave still switch whole cells.
- Checked: pictures before / after at 8 places (the mark, Tabasalu, the motorway at 7664,8497, Väo, Kristiine, Rannamõisa ring); invariants.mjs 14. No heights, no meshes changed.

## A country road's verge: the wheel no longer drops off the asphalt (20 Dec 2026)
- Martin: the edges of the new map's big roads were bumpy and full of holes; the whole road must be one surface without jumps. Cause, measured with an
  edge roller (lines at the edge, 0.4 m in, 0.6 m and 1.5 m out, every 0.5 m): off the asphalt the car stands on the terrain 7 cm low (world.ground)
  and the asphalt lies 6.5 cm over it, and the terrain falls to the ditch, so 0.6 m past the edge the ground was 0.15..0.3 m under the asphalt and
  every tooth of the edge was a step (Paldiski mnt square -28125,11625: 32 steps of 0.15 m+ and 8 lips of 0.2 m+ along 4 km of edge).
- `Roads.verge( x, z )`: out of town (`inTown`) the nearest kind 1..2 piece (laneDepth's list, `lanesOf`) whose asphalt ends within `VERGE` 2.5 m.
  world.ground lays the verge from the height 0.3 m inside the edge: 5 % fall for 1.2 m, then to the ground by 2.5 m; only where the drop is under
  0.4 m (a bank or embankment keeps its slope). Physics only: the drawn ground is unchanged (the car rides at most a few cm over it). The same
  square after: 1 step, 0 lips. Cost: world.ground off the asphalt 1.5 -> 2.7 us a call.
- A way can be mapped wider than its drawn asphalt (Pärnu mnt by Saue, -10121,15078: 10.5 m mapped, asphalt to 3.75 m): world.ground walks the
  normal inwards from 0.3 m inside the mapped edge (0.5 m steps, at most 3 m) to the last drawn asphalt and measures the verge from there.
  Edge roller on 11 kind-1 squares of the new area: 34 steps and 25 lips before, Saue's square 10 / 13 -> 3 / 0; the lips left are Paldiski's
  kerbed town streets (right) and banks over 0.4 m.
- Same day: laneAt counts the verge as the road out of town (game-modes.md, Boonusklass).
- A cross-section probe and an edge roller for this work (not in the repo): rows across a way every 2 m with world.ground, surface, raised,
  laneAt.off; lines along both edges. Worth turning into a map health detector for edges (lanes.py samples only the wheel tracks).

## A main street's own height jumped at a vertex or two (map health, 20 Dec 2026)
- 10437,-1270 (Maardu, way 4854): the map read the pipe bridge over the street as the street, 1.5 m up within 7 m. A scan of every street of kinds 1 and 2 with its rows (over 12 % with a bend of 12 %+ beside it, 0.7 m+) found five on the map:
  also 6327,-9668 (5925), 18860,-6600 (13071), 9468,-4468 (9716), -8473,-1422 (4254: two corrected runs of bare-ways.py with 12 m of the map's old height left between them). All on the 1 m bare ground now, rows in hand-rows.json;
  9478,-4468 is a real bank (14 %). invariants.mjs 17 runs the scan. Read rows along the line between their points, as `levelOn` does: they are thinned, and a test of the points alone finds 94 false ones.

## Kinks of a street's own all over the map, and the west's rows without ids: kinks.py, bare-ways.py NEAR (map health, 20 Dec 2026, midday)
- `scripts/levels/kinks.py` lists every place where a kind-1 or 2 street bends over 0.45 m in 15 m each way and the 1 m bare ground under it does not: crowns, hedges and old banks read into its height. 266 on the map, up to
  2.1 m (2949,182; 964,435; -31170,4616; -5338,4389), none of them seen by lanes.py or steps.py: the climb is spread over 10..20 m. `fix` lays them on the bare ground with bare-ways.py's new mode `NEAR` (only within 100 m of
  the place, eased over 40 m with a smooth curve, and a crown over the street no longer makes it a "ramp?": only a surface at the way's own level off the ground does). 266 -> 108; left: ways by walls and decks (`blocked`), real
  banks, `WILD` (lanes over dunes and quarries) and scripts/levels/kink-off.json (came out worse).
- **The west's ways have rows now**: way-levels.json `west` is a list of profiles WITHOUT ids (the numbers change with every build of the west); roads.js `westLevel` finds a point's profile by place (0.5 m) and by the height the
  map has there (y + dy, 0.25 m, so a road over or under it is not taken). The scripts keep them by this version's id + 1e6 in scripts/levels/west-rows.json. After a new west build run kinks.py fix again: invariants.mjs 18 fails
  when a profile lies on no way.
- **The ring road at Harku (-12197,13607)**: its embankments were half built when the surface model was flown, so the map had the carriageways 1..3 m apart in height with concrete walls between them. The ground model is younger and
  shows the finished road: bare-ways.py `NEWER` (places where it counts alone, right up to the bridge's ends), and false-walls.py takes the walls out. A verdict `stale` against the surface model does not mean the place is right:
  look at the ground model first.
- Not done: 900 runs (112 km) in the west and 340 (34 km) in the old area lie 0.45..1 m under the ground evenly, without a kink: `KIND=2 bare-ways.py` lists them. Their rows would add some 900 KB to way-levels.json, which goes to
  every player at the start: they need a file of their own, read by place (per 2 km square) first.

## A ramp leaves a big road level with it (map health, 20 Dec 2026, afternoon)
- The map build drew a ramp's height as one even grade from the fork to its foot. The real one runs level beside the main road first, so 5..10 m away from it the ramp stood up to 3 m under (or over) the carriageway, and the build
  put concrete walls between them: both ends of the ring road's bridge by Saku (-9345,13822; -9110,13888), Narva mnt's bus stop lane (17584,-1826), a road and a lane at Vääna (-18232,-2690), long stretches of Pärnu mnt
  0.6..1.1 m apart from the carriageway beside them (-13932,22517; -13754,21232; -13833,23642).
- Found by: two ways 2..13 m apart, the ground (1 m DTM) level between them, one on it and the other 0.45 m+ off, the surface model agreeing with the ground. About 30 places out of town laid on the ground with bare-ways.py `NEAR` (`KIND=3 LIM=0.2
  MINL=4`, 100 m round each), the walls out through false-walls.py `PLACES`. About 28 such places inside the town are left (the same list: LIST=1 invariants.mjs 19 names the main ones).
- The two loops by Saku (35190, 35191) have hand rows (hand-rows.json): OSM has them 25..40 m outside the loops the lidar and the 2023 photo show, so the ground under their axis is the old bank's slope. Level to 47 / 45.5 m beside the
  ring road, then one even grade of 8..9 %.
- A crown-covered bank again: street 25692 (6790,-7936) lay 3.4 m under its ground (`ground-rows.py 25692 25564`).
- bare-ways.py `NEWER` also holds a place where things parked in a row were read as the lane (Paldiski's quay, -39130,9878). Test: invariants.mjs 19 (main ways side by side over 0.6 m apart: 133 -> 120 places, the rest real ramps and walls or in town).

## A street past the chunk's seam shapes the ground on this side too: src/rim-seeds.js (map health edges, 20 Dec 2026, afternoon)
- `spread` (roads.js) brings a chunk's ground to its streets over 12 m, on the chunk's own 250 x 250 cells: a street running just past the seam was unknown there. On one side of the seam the bank, on the other the bare terrain: an
  upright face right at the asphalt's edge, 1.2 m high and 75 m long at -13750,21445, 0.94 m beside the motorway at 13750,-2092, 0.83 m at -9473,13750. lanes.py does not see it (off the wheel tracks), edges.py did.
- `rimSeeds` gives the outermost ring of cells the distance to the street's edge and its offset, from the neighbours' ghosts (they reach 14 m) and the own pieces that run on; the distance transform carries them in. A chunk with no
  street of its own is shaped too now. Not where the chunk has walls.js walls, map walls (`rw`) or a cutting: a level ends at its wall there.
- Measured with `scripts/health/seams.py "x,z" ...` (the ground 5 cm on both sides of every seam near a street): eight squares, 638 -> 348 m with a face over 0.25 m, 63 -> 41 places, no square worse. What is left stands by walls
  (Ülemiste 1750,1657; Laagna 5750,-414) or is a wall chunk beside a plain one (13750,-1944: 0.69 m; 134,250 in the old town: 1.25 m): next, let the seeds in where no wall stands between the street and the seam.

## Streets and lanes beside a big road at another height than the ground between them: side-ways.py (map health, 20 Dec 2026, evening)
- The rest of "A ramp leaves a big road level with it", now as a script: `DTM=.cache/dtm python3 scripts/levels/side-ways.py OUT.json [fix]` lists two ways 2..13 m apart (one of kinds 1 / 2) with level bare ground between them, one on it and the
  other 0.45 m+ off, the surface model agreeing; `fix` runs bare-ways.py `NEAR` 100 m round each. 100 places on the map before, 52 after. Left on purpose: garage ramps (`sunk`), ways by walls and decks (`blocked`), too steep (5364,-6652; 4611,-6916; -14672,-1812).
- Largest: 4940,-2945 (the delivery lane behind Pirita's shops, 2.3 m), 11141,2032; -5217,8271; -11565,2537; 1216,-367 (the way into a car park); the ring road at -11450,13850, three carriageways 0.4..0.9 m apart: there the surface model
  is older than the road (`NEWER` in bare-ways.py).
- Looked at on the 2023 photo first, and left out (bare-off.json): -2585,3990 (a sunk ramp between walls: wants garage-ramps.json), 1352,831 (a pit in the ground model), -5174,7045 (a 0.26 m step at a bank); `WILD`: the new highway at 1836,9884,
  forest in both surveys. Invariants 18 / 19 count a few more real banks since (limits 100 and 124); test of this: invariants.mjs 21.
- `fix` needs the machine's memory for itself: no browser beside it.
- 20 Dec 2026, night: a footbridge's round end beside a street lay up to 1.5 m over the lane, unseen (6541,-2065, 0.74 m): roads.js takes a deck's cap off a ground street within 0.6 m, for a footbridge within 1.5 m.
- 20 Dec 2026, night: the seams of chunks with walls (rim-seeds.js `clearOf`). The whole chunk took no seeds from past its seams as soon as it held one wall; now only the seam cells within 14 m of a wall, or beside cells a wall's correction
  or a cutting holds, go without. Six squares (13875,-1875; 375,375; 1125,1125; 1125,1875; -375,2625; 2625,375): 248 -> 130 m of face. What is left stands at walls (1389,2000; 2960,250) or on slopes the two chunks' own streets shape
  differently (134,250: 1.15 m). 1000,1987 has 1 m of new face in a yard's slope.

## An unseen pit beside the asphalt where the ground mesh dips (map health edges, 20 Dec 2026, night)
- `dipGround` lets the car stand on the ground mesh as drawn, and the mesh goes down along a lower street beside this one. The way's own kerb and strip are drawn over it at the street's level and no raster knows them, so the car fell 0.5..0.9 m
  right at the edge (-6960,10944, 50 m long; the Saku loops 11485, 35191). world.js ground: where only the dip opens the drop (up to 1.2 m, the undipped ground within 0.4 m) the verge runs out over it as it does over level ground.
  Only out of town, where `Roads.verge` answers; in town the same pit is not measured yet.
- Twelve squares of edges.py: half metres over a limit 2 644 -> 2 333, places over 0.3 m 69 -> 60.
- edges.py now leaves out what lies behind a crash barrier or a parapet (`world.barrier`, `railHit`) and anything 1.2 m+ up (an abutment). Still not in D1 or the gate: what is left over 0.3 m at 1.5 m from the edge is mostly a paved strip hanging over a
  slope (-12165,13627; -12379,13529) and bridge ends (7644,8503; 13663,-2251; -7171,11030), looked at 6 places in all.

## The wheel follows the drawn street on a hill: src/wheel-level.js (map health lanes, 20 Dec 2026, late evening)
- why.py over the 23 open jumps in town: in 14 the drawn asphalt steps 0.05..0.11 m and only what the car stands on steps 0.15 m+. Two causes: `paveOne` gave the 0.5 m sub-cell's middle height and blended it only with neighbours within
  3 cm (a staircase over 6 %), and `driveY` took the higher of the drawn surface and the street's 1 m raster, whose cells at the street's edge are not blended (0.15 m treads on a hill, 5..10 cm over the asphalt in the picture).
- `treadAt`: the sub-cell's height plus the slope its neighbours agree on (the gentler of the two sides, 0 where they disagree: a kerb stays a step, nothing runs past an edge). No extra memory, unlike branch `claude/drawn-plane`, which this
  replaces (do not merge it). `carried`: the drawn surface carries the car, the street's raster only where the drawn one lies more than 0.12 m (`LAG`) under it.
- Compared in ONE page on the same built streets (old and new driveY one after the other: the way to test anything that changes only what the car stands on, 20 s a square): 18 squares 18 -> 7 places; the roughness (rms of the second difference at
  0.2 m) 10.7 -> 1.2 mm at -14600,-1836, 7.2 -> 3.0 at -1058,5022, 8.8 -> 2.3 at 1230,951; on flat streets up to 0.7 mm more (the drawn joints are felt now).
- A wider limit for the slope (0.2 m a sub-cell) and a smaller `LAG` change nothing. Left in town, 13 places: real drawn edges (1220,-168; 1230,951; 2813,1340; 400,1077), edges that the higher raster used to hide and that read 0.15 now (-4300,5465; 1715,-941;
  -750,5062; -1550,3964) and deck ends (-2320,3311; 1900,-969).

## Streets that share a node stand at one height: scripts/levels/nodes.py (map health, 20 Dec 2026, late evening)
- The scripts that bring streets to their real height (way-levels.json) each took some ways; where a way without rows shares a node with a corrected one it kept the map's height: 33 nodes, up to 0.81 m apart (-120,739), one of them a 0.26 m step with a kerb
  drawn across the road on the old map's west edge (-10000,12979). forks.js blended most of them into humps, so lanes.py saw one.
- At every one the 1 m bare ground agrees with the way already corrected. `nodes.py` lists them, `nodes.py fix` lets the others climb to it over 18 m (or 18 x the height), round after round until no node is left; hand-rows.json keeps the old area's rows,
  west-rows.json the west's. T1's road tunnel (`OFF`) is two levels on purpose. **Run it after any script that writes rows**: invariants.mjs 24 fails otherwise.

## A kerb beside a drawn edge is no slope: wheel-level.js `oneSided` (map health lanes, 21 Dec 2026, early morning)
- Four of the open jumps (9998,-4298; 5170,-9499; 5748,10920; -21176,-250; 0.16..0.2 m) were a raised pavement (`sw`) at the lane's edge where the next sub-cell is not drawn (a chunk seam's margin, the pavement's own edge). `treadAt` took
  the pavement's 8 cm rise over the asphalt as the slope (one side NaN: the other side's rise was used as it stood) and ran it on past the edge, up to 0.9 sub-cell when the sub-cell was borrowed: the car stood 0.1 m over anything drawn.
- Now a one-sided rise counts only as far as the sub-cell beyond it rises the same way (the smaller of the two, 0 where they disagree). A first cut that dropped it unless the two agreed within 2 cm took the slope off a 16 % street at
  an area's edge and made a new 0.16 m place (-4449,5657): do not.
- Physics only, nothing drawn changed. lanes.py 21 squares: the four gone, no new place against the old code (2_2's two places at 1749,1688 / 1749,1576 are the same with the old code: first measured since 20 Dec 17:15). Test: invariants.mjs 23.

## One polygon offset per street surface (21 Dec 2026, morning)
- flat.py (detector 4) found surfaces lying within 3 mm with the SAME polygon offset: they z-fight. Kerb top vs asphalt (a kerb running
  level into another street's lanes, 6 600 m2 in 147 squares), asphalt footway (`walk`) vs paving (3 900 m2), gravel vs sand (470 m2).
- Order now (strongest first): mark, paving -5.5, walk -5.25, cobble -5, asphalt -4, kerb -3.5, parking -3, gravel -2.5, sand -2, turf -1.5
  (units; factor -0.5 or -0.25). Walk stays under paving to match the area loop's `RANK` (paving > walk > parking). invariants.mjs 27 fails
  when two of them share an offset (asphalt / parking may: drawn alike).
- An offset only settles faces that are level. Faces that CROSS (draped on different grids, one a cm over then a cm under: asphalt vs
  gravel 3 600 m2, vs cobble 2 800 m2) are not fixed by it; that needs one surface cut out under the other (the `under` mechanism).
- Same cause outside roads.js: boxes built flush (silja.js beams into the ceiling, wash.js walls into the roof) now run 5 cm into the slab.

## The base map's asphalt goes under a street of setts or gravel (21 Dec 2026, late morning)
- flat.py: a street whose OSM `surface` is setts, gravel, sand or grass (w[ 6 ]) is drawn as its own ribbon, and the base map's carriageway polygon (type 4, asphalt) under it
  was laid too: draped on another grid, the two crossed a cm over, a cm under, and asphalt showed through the setts in blotches (asphalt vs gravel 3 600 m2, vs setts 2 800 m2
  in 147 squares; Toompea's lanes, Kadriorg, the gravel lanes of Nõmme). `ribbonMask( ..., surfaced )` holds those streets alone (inset 0, square ends); AreaGrid's `sink` lays
  every node inside them 6 cm under the street's raster (`laneY`), and a cell with such a node is cut finest (0.63 m), so the sunk part follows the street's edge. Nothing is
  left out (no holes), the car stands on the ribbon as before. Only for GRID4: GRIDS / GRIDP and the lane masks still mean drawn asphalt.
- 13 squares 4 937 -> 2 362 m2 of fighting surface (part of it the morning's offsets); lanes.py 13 squares, holes.py 7: no new place (5_0's 4018,-0.2 is the same with the old code).
  Pictures before / after at 3 places: setts and gravel now whole. Test: invariants.mjs 28, golden.json 3 places.
- Left: the rim where the sunk cell rises to the asphalt beside the street (up to 0.63 m), sett streets by a wall (the old polygon() there), the airport apron (`Lambert#ffffff+map`
  vs parking, 3599,2149: malls.js / airport deck over the base map) and gravel ways on a yard (gravel vs parking, -637,2170).

## Places that lay their own paving over the map: `roads.over` (map health flat, 21 Dec 2026, midday)
- flat.py: the airport's apron, runway and taxiways (airport.js, smoothAt + 10 cm) and the fuel stations' forecourt slabs (fuel-kit.js, heightSmooth + 8.5 cm) lay over the base map's car parks, yards,
  footways and carriageway, draped on other grids: the two crossed a cm over, a cm under (Lambert#ffffff+map / fuel:Standard#ffffff+map vs roads.parking / paving / asphalt, about 2 400 m2).
- main.js `roads.over = { near( flat ), at( x, z ) }` (airport.over: its paving mask, made on the first question; fuel.over: `courtAt`, the roof's frame + 1.6 m). roads.js area loop: `ovr` joins `under`
  (Builder.polygon) and `skip` (fillPoly) for every type, GRID4's `under` too. The car stands on the module's own surface there: airport's ground hook and Fuel's (`heightSmooth + 0.085` where driveY is null).
- Street ribbons (OSM service ways over the apron 5625 / 5623, streets through a forecourt's edge): see "Street ribbons under a module's own paving" below. Kristiine's hand-built station is not in fuel.over.
- A new place with its own paving: give it an `over` like these and add it to main.js's `roads.over`. Test: invariants.mjs 29.
- (21 Dec 2026, afternoon) The kart tracks too (kart-track.js `over`: the track's asphalt and 0.25 m past its edge, `lane()`): at Õismäe a base map car park lay under the track and crossed it, 960 m2 in square -9_4 (-6544,3357) -> 0;
  the square 1 027 -> 66 m2. The track's own ground hook carries the car there. The first full flat.py pass with the morning's code (191 squares again) took the city 26 233 -> 18 783 m2 before this.

## Asphalt and paving that crossed: service ways under paved yards, paved footways under a street (map health flat, 21 Dec 2026, late afternoon)
- flat.py: the biggest open pair was roads.asphalt / roads.paving (about 2 100 m2 in 223 squares). Two causes, both draped on different grids and crossing a cm over, a cm under:
  (1) a service way's ribbon (kind 3, asphalt, `stripLaid`) over a base map paved yard (types 1, 2, 6: `RANK` 3), e.g. the sunk ramp yard at 4674,-429 had dark asphalt blotches in the
  light paving; (2) a footway of paving, setts or gravel (kind 4+) across a car street's asphalt (a crossing), e.g. -9944,14105; 15444,-4743; 5882,-7416.
- (1) stripLaid takes `drop( x, z )`: the ribbon's corners inside such a yard go `PAVE_SINK` (6 cm) under it, so the paving wins as RANK has it. (2) such a footway is laid in 1 m rows
  and every corner inside the street's drawn asphalt (`inRib0`) goes PAVE_SINK under. Only the picture: the car stands on the street raster / the drawn top as before.
- 14 squares (old code measured again as the gate's base, before3): asphalt / paving 603 -> 154 m2, all pairs 2 025 -> 1 556 m2; lanes.py 10 squares and holes.py 6: no new place
  (-24_19's -17333,14250 is the same with the old code, its first lanes.py measure). Pictures before / after at 4 places (the yard: blotches gone; headless shows no z-fight elsewhere).
- Left: what crosses beside it is a junction hull or the plain `strip()` way (no stripLaid); the rim where a sunk corner rises to the edge. Test: invariants.mjs 30, golden.json 3 places.

## A street's own footway band does not lie on the base map's footway (map health flat, 21 Dec 2026, evening)
- flat.py: the biggest open pair after the morning was roads.paving / roads.walk (about 1 900 m2 in 147 squares). why: the paving was the street's own footway band (OSM `sidewalk`, `B.paving.strip` HW + 0.25..2.6 m,
  6.2 cm, 4 m pieces) and the walk the base map's asphalt footway (type 5, 7.3 cm) and its raised `swa` on another grid at the same place: the two crossed a cm over, a cm under (4584,-38; 3455,2027; 2037,-267).
- roads.js `based`: the band is left out where `A4` holds a base map surface (carriageway, yard, car park, footway, island) at 0.9 and at 2 m past the edge. The base map is kerb-exact; the band was a guess. Outside
  Tallinn (no base map) nothing changes. The kerb stays.
- 12 squares: paving / walk 770 -> 134 m2, all pairs 3 467 -> 2 747, no pair up; lanes.py 8 and holes.py 6 squares: no new place (the gate's three were the same with the old code). Pictures before / after at 2 places
  (headless shows no z-fight; the band's light dashes in the walk are gone). Test: invariants.mjs 31, golden.json 3 places.
- How the sources were found: a probe with `window.__dbg` reading `c.upS` (which build step's triangle is on top) round the place and the chunk's data (`d.a` types, `d.sw` / `d.swa` triangles, ways within 3 m) plus a ray
  down through the road meshes for every material's height.

## Base map asphalt yards go under paving too (map health flat, 21 Dec 2026, evening)
- flat.py: roads.parking / roads.paving (about 1 400 m2) was mostly a base map asphalt yard (type 0) and a paved yard, square or island (types 1, 2) lying over each other: `RANK` had no place for type 0, so both were laid
  and crossed (99,771; -811,906). `RANK` 0 = 1, as OSM parking: the yard is left out under the paving. Not within 1.5 m of a street cell (`lane`): there the paving's edge stood as a 0.16 m step on a service lane (101.9,407.2).
- 10 squares: parking / paving 625 -> 164 m2, all pairs 3 451 -> 2 680, none up but paving / world.ground 73 -> 77; lanes.py 7 and holes.py 6 squares: the only new place was the one above, gone with `lane`.
  Still crossing: pairs in two chunks (`ARV` holds only the chunk's own areas: -3287,3241; -2687,-1262).

## A junction's hull goes under a street of setts (map health flat, 21 Dec 2026, night)
- flat.py: roads.asphalt / roads.cobble (about 1 700 m2) was mostly the junction hull (`jp`, asphalt, ~2 m fan triangles on capY) lying over a setts or gravel street's own ribbon on another grid: they crossed and
  asphalt showed through the setts at nearly every junction of the old town (280,-293; 348,-443). The hull's corners inside `inRibS` (the surfaced ribbons, as GRID4's `sink`) now go PAVE_SINK under. The middle of a
  junction no ribbon covers keeps the hull's asphalt; a hull reaching into the next chunk is sunk only on this chunk's side.
- 5 squares asphalt / cobble 707 -> 167 m2; lanes.py and holes.py the same 5: 0 places. Pictures before / after at 2 junctions (blotches gone). Test: invariants.mjs 33, golden.json 2 places.
- Same run, detector 4 itself (roll-flat.js): two faces seen from opposite sides (single sided, one facing up and one down, e.g. a mall sign's accent strip under its box) never show at once and are not counted any more
  (malls #2b2e33 against the accent colours: about 500 places map-wide). Do not take that rule out to find a "fight" again.
- Looked at and left: sea vs ground (`roads:Standard#23424c` / world.ground, 2 000 m2) is the 5 m ground mesh crossing the open sea's plane (-0.14) and the chunk water along every shore at a shallow angle. Dropping
  the bed under sea-level water from the sea plane and lifting dry land 4 cm over it did not help (Pirita 6_-5 303 -> 389 m2): the crossing stays a band on a 5 m mesh. Wants a finer shore, not an offset.
- Same night: a gravel track or path (kind 4+, OSM `surface` gravel) across the base map's asphalt (carriageway 4, car park 3, yard 0) where no car way's ribbon is crossed it the same way (9222,-324: sand-coloured
  blotches in the street; 6626,-1893). The crossing rule (`xing`) asks `T4` (those area types, by cell) as well as the ribbons: such a path is laid in 1 m rows and its corners over the base map's asphalt go PAVE_SINK under.
  5 squares asphalt / gravel 332 -> 100 m2, all pairs 868 -> 522; lanes.py and holes.py the same 5: no new place. Pictures before / after at 2 places. Test: invariants.mjs 34, golden.json 2 places.

## An asphalt street and a street of setts that meet: the bigger one wins (map health flat, 21 Dec 2026, late night; live 22 Dec)
- flat.py: after the hull fix most of roads.asphalt / roads.cobble left was two car ribbons over each other where a sett or gravel lane ends in an asphalt main street (877,-390: lane 4640 in Narva mnt's 10007;
  1411,468; 1036,-219 the other way round: an asphalt service lane in a sett street of kind 2). Both are laid with `stripLaid` on their own rows and crossed a cm over, a cm under.
- roads.js: `KA` / `KS` hold per half metre cell the smallest kind of an asphalt / a sett ribbon there, 1 m inside its edge. A car way of a bigger kind number than the other ribbon at a corner sinks it
  PAVE_SINK (`surfLoses`, `asphLoses`, as `drop` of stripLaid, with the service-way-under-paving rule). The junction hull sinks inside a surfaced street only where no bigger asphalt street wins (`hullSinks`).
  Two of one kind are left as they were: the loser sunk met the base map yard under it (182,1136: cobble / parking up). At the edge itself (inset 0) a sunk corner tilted the loser's last triangle.
- 22 Dec: gravel is left out (`surf !== 2`): a gravel lane's sunk end crossed the junction hull in the band where it slopes (-21465,-144, square -29_-1 38 -> 45 m2). The hull sinks in the
  whole surfaced ribbon (`inRibS`) as before and stays up only where a bigger asphalt street wins: on KS alone the band between KS and the ribbon's edge fought the gravel (-2832,-2671).
  Masks 1 m in, not 0.5: a sett lane running alongside a main street 0.4 m into it tilted at an island's kerb (1859,759, 0.16 m in lanes.py). Sinking the hull twice where the loser sank made it worse.
- 14 squares: overlapping surfaces 14 349 -> 14 209 m2 in the city, asphalt / cobble in 0_0 51 -> 27 m2; lanes.py and holes.py the same. Square 0_0 jumps 285 / 565 m2 run to run on
  either code (a texture at Vabaduse väljak, `Standard#ffffff+map`, 284.8 m2, in or out). Test: invariants.mjs 35, golden.json 2 places.

## Yards and car parks under a gravel or sett street (22 Dec 2026)
- flat.py: a service way of gravel or setts (OSM `surface`, kind 3) across a base map asphalt yard (type 0) or OSM car park (type 3) lay on the street raster, the yard
  draped on the ground: the two crossed a cm over, a cm under (gravel / parking 655 m2 in the city, -637,2170; 1087,466; setts 1194,220). roads.js area loop `underS`:
  the yard is left out under the surfaced ribbon (`inRibS`), split down to ~1 m at its edge as for other overlapping areas. Only the picture changes.
- Tried first and dropped: sinking the street PAVE_SINK under the yard. It then lay level with the base map carriageway (`sinkS`) and the junction hull (`hullSinks`),
  both already 6 cm under a surfaced street: asphalt / gravel +130 m2, asphalt / cobble +83 m2 in 13 squares; keeping 2 m off them still left it worse.
- Checked: 13 squares old / new code, 2 066 -> 1 584 m2, no pair rose; lanes.py and holes.py the same places; pictures before / after at 3 places (headless shows no flicker). Test: invariants.mjs 36.

## Street ribbons under a module's own paving: OVER_SINK (map health flat, 22 Dec 2026)
- flat.py: a car way's ribbon (stripLaid, on the street raster) through the airport's apron or a fuel station's forecourt slab (`roads.over`) crossed the module's paving, a cm over, a cm under (Lambert#ffffff+map / fuel vs
  roads.asphalt, 3605,2137; 7716,8547). Its corners inside `ovr4` now go `OVER_SINK` 0.15 m under (PAVE_SINK 6 cm left it inside the slab where the raster lies a few cm over the ground, -17945,13838). The sub-cells of
  `c.upY` there are lifted back to the street raster + 7 cm, so the car stands where it stood (on the sunk ribbon it sat 0.1 m into the forecourt). OVER_SINK must stay under LAG + 7 cm (wheel-level.js).
- 12 squares old / new: 1 480 -> 1 019 m2, none up (airport 4_2 436 -> 155); lanes.py and holes.py the same places. Footway paths (kind 4) across a forecourt changed nothing measured (fuel / paving is another layer): not in.
  Test: invariants.mjs 37, golden.json 3 places.

## Service ways under the base map's asphalt footways too (map health flat, 22 Dec 2026, morning)
- flat.py: the biggest single places left were roads.asphalt / roads.walk (40..51 m2 each: 6045,-283; 2543,290; 1222,-1158): a service way's ribbon (kind 3, stripLaid on the street raster) laid over a base map
  asphalt footway (type 5, 7.3 cm, its own grid). The two crossed a cm over, a cm under: dark blotches in the lane. The ribbon's `pave` list now takes RANK 2 areas as well as RANK 3 (`q.r >= 2`): its corners inside
  a footway go PAVE_SINK under, so the footway wins, as it already did over the junction hulls. Only the picture.
- 10 squares old / new code: asphalt / walk 424 -> 178 m2, all pairs 1 612 -> 1 390 m2; -5_4 141 -> 148 and 5926,-432 (asphalt / verge, Laagna's `verge` laid before the area loop) 11.5 -> 23: the sunk lane shows the
  footway, which fights that verge instead. lanes.py and holes.py the same 10: the only new place, 943,-865 in 1_-2, is the same with the old code (first measure since 20 Dec). Pictures before / after at 3 places
  (blotches gone). Test: invariants.mjs 30, 38; golden.json 3 places.
- Probe for such pairs: `Builder.mesh` keeps the build-step tags in `mesh.userData.tg` under `__dbg`; a ray per 0.25 m through all road meshes names both surfaces of a fight (material:tag / material:tag).
- Left (same morning's list): base map carriageway (type 4) under a paved yard (type 1, 3861,-1165, 37 m2), a street's footway band over the walk (walk:sw, -5601,5640), asphalt / paving spread over 880 small places.

## The base map's carriageway goes under its paved yards and islands: GRID4 `pav4` (map health flat, 22 Dec 2026, morning)
- flat.py / the probe: most of the biggest roads.asphalt / roads.paving places were the base map's own carriageway (type 4) under its paved yard or island (types 1, 2): 3861,-1165 (paved area over a carriageway sliver),
  7408,-275 (a paved median with asphalt shards in it), -4907,2096. Type 4 is laid on GRID4 (layOnGrid), which never looks at polygon()'s `under`: only the grid's own mask counts. RANK had no place for 4.
- GRID4's mask now asks `pav4` too: inside an area of type 1 or 2 (ARV, bucketed by 25 m), except within 1.5 m of a street cell (`onRoad`, as the yards). Not the footways (5, 6): one on a bridge or in a tunnel lies
  over the carriageway it crosses (otherLevelOf), and leaving the carriageway out there would open a hole in the street. GRIDS (relayed surfaces) keeps the old mask (`u4base`). Only the picture.
- 13 squares old / new: asphalt / paving 219 -> 118 m2, all pairs 783 -> 681, none up; lanes.py and holes.py the same 13: no place changed. Pictures before / after at 3 places (median clean, shards gone).
  Test: invariants.mjs 39, golden.json 3 places. Frame rate not measured (fewer triangles; one bucketed lookup per grid node).

## Tracks of setts or gravel go under the base map's paving and footways too (map health flat, 22 Dec 2026, late morning)
- flat.py: a path or track (kind 4+) of setts, gravel, sand or turf across a base map paved yard or square (type 1), island (2) or footway (5, 6) crossed it a cm over, a cm under: sett and gravel blotches in the paving
  (Toompea 211,159; 90,316; gravel / walk 527,-678). The crossing rule (`xing`) asked only the asphalt (`T4` 1); `T4` 2 now holds those paved types (type 1 is read for it alone, A4 unchanged) and a `soft` track (not
  paving, walk or asphalt) is laid in 1 m rows there with its corners PAVE_SINK under, so the kerb-exact base map wins. Only the picture.
- 8 squares old / new code: cobble / paving 215 -> 78 m2, gravel / paving 101 -> 18, gravel / walk 45 -> 20, all pairs but Vabaduse väljak's texture 1 203 -> 927 m2, no pair up; lanes.py and holes.py the same 8: 0 places.
  Gate `--allow 0_0`: Vabaduse väljak's texture (`Standard#ffffff+map` / paving at 219,330) reads 285..565 m2 run to run on either code. Pictures before / after at 3 places. Test: invariants.mjs 42, golden.json 3 places.
- Tried and left out: a car way of setts or gravel over a base map paved yard (5138,-420): the yard left out under the ribbon (`underS` as for type 0 / 3) took the blotches away, but the yard's rim kept 1..1.3 m teeth
  along the ribbon's whole edge, a sawtooth where the photo has a smooth line. Wants a cut along the ribbon's edge, not the whole-triangle `under`.

## Railway sleepers lie on the ballast bed's plane (map health flat, 22 Dec 2026, afternoon)
- flat.py: roads.gravel / roads.sleeper (275 m2, most in the rail yards: -1881,-1956; 4548,1457; -1419,-1984). The ballast bed (`B.gravel.strip`, 0.085 over heightSmooth) has a vertex only at its two edges
  (hg + 1 m out) every 3 m; each sleeper's corners sampled heightSmooth themselves at 0.12, so on the terrain's curve across the track they dipped under the bed: half-buried sleepers, flickering.
- Sleepers now take their height off the bed's edges at their own place, linear across (`bedY`, Builder.rect's new `yAt`), and lie at 0.14 (5.5 cm over the bed): along the track the bed is two triangles a step
  and still bends away by up to ~2 cm. 23 squares old / new: sleeper pairs 287 -> 49 m2, all pairs 1 724 -> 1 486 m2. Left: switches, where two tracks' beds overlap (-835,66). Physics unchanged (sleepers are
  not in `c.upY`). The bridges' sleepers (structures.js) use the same `bedAt` for bed and sleepers and were not touched. Test: invariants.mjs 44, golden.json 2 places.

## Areas over a chunk seam: public/area-over.json (map health flat, 22 Dec 2026, late afternoon)
- The base map's polygons are cut at every chunk's edge, but an OSM car park (area type 3) is listed whole in one chunk and runs on into the next. `underOf` (the area loop's `RANK`) knew only its own chunk's areas,
  so where such a car park reached over the next chunk's paved yard, island or footway the two were laid and crossed (parking / paving, -3287,3241: the car park's asphalt ran 25 m over the paving; -2687,-1262).
- `node scripts/areas/cross-areas.mjs` -> public/area-over.json (31 kB): per chunk, the neighbours' higher areas one of its own areas reaches under (175 on the map, ~1 960 m2 of overlap; walkfix's left-out pieces
  not counted), `chk` = the chunk's own area count. roads.js puts them into `ARV` with `nb`: only `underOf` uses them (not GRID4's `pav4`, not the service ways' `pave`). **Run it again after a map build**:
  invariants.mjs 45 fails when the file is not the packed map's.
- 12 squares old / new code: parking / paving 109 -> 41 m2, all pairs 872 -> 800 m2; one pair up (-1_1 paving / world.ground 14.7 -> 19: the ground under the paving at -1,1080 that the car park had hidden).
  lanes.py and holes.py the same 12: no new place (-1_1's -525.9,940.4 is the same with the old code). Pictures before / after at 2 places. Test: invariants.mjs 45, golden.json 2 places.


## The ground mesh goes under the laid surfaces too, not only the streets (map health flat, 22 Dec 2026, evening)
- flat.py after a fresh pass over 154 squares (city 11 580 -> 9 318 m2 by the re-measure alone): the biggest pairs after the sea were roads.parking / paving / walk / asphalt against world.ground (about 1 630 m2).
  The 5 m ground mesh runs straight from node to node; a yard, car park or footway draped on its own grid lay 19 cm over it on level ground but crossed it on every hollow, bank and wall foot, a cm over and a cm under.
- ground-dip.js takes `A` (roads.js `laidTops`: per 1 m cell off the streets the lowest of its four drawn sub-cells in `c.upY`) and brings the nodes over such a cell 3 cm under it, as for the streets (no edge pass:
  a surface's own edge needs none). Same limits: MOST, WALL / DEEP, `shut`. The car stands on the drawn top there anyway; only the picture changes.
- 10 squares on one code version, old / new: surfaces / world.ground (not the sea) 557 -> 129 m2, all pairs 1 291 -> 845 m2, none up but sea / ground 127 -> 129 (noise). lanes.py: the same places (three new to the
  record, -5016,821; -919,4987; -1372,-852, are the same with the old code on 5174); holes.py 9 -> 7 places (the ground pokes at -1017,4790 and 5479,-393 gone). Pictures before / after at 2 places (no hole, no visible change headless).
  Test: invariants.mjs 46, golden.json 2 places. Left: -7_1 (49 m2) and 7_-1 (36 m2) still have surface / ground pairs: look at what stays (walls, `shut`, MOST).
