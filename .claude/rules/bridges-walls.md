---
paths:
  - "scripts/bridges/**"
  - "scripts/walls/**"
  - "src/walls.js"
  - "src/pits.js"
  - "src/garage-ramps*"
  - "src/structures.js"
  - "src/structures-data.json"
  - "src/deckwalks-data.json"
  - "src/deckcuts-data.json"
  - "src/passages.js"
  - "public/deckext.json"
  - "public/walkfix.json"
  - "public/walls/**"
---

# Bridges, viaducts, vertical walls

## Bridges and viaducts (Dec 2026)
- Heights come from the lidar surface model, not from guesses: `python3 scripts/bridges/fetch-dsm.py $CITY_CACHE` downloads the
  1 m DSM sheets (geoportal `ndsm_abs_1m_geotiff`, 4 MB a sheet, about 340 sheets) around every bridge of the OSM extract and
  writes $CITY_CACHE/dsm-bridges.bin (50 m blocks within 320 m of a bridge). prepare-extra reads it (`dsmAt`, `dsmRoad`):
  every point of a bridge way takes the deck height (`r.dsm`), the ramps and the streets around and under a bridge take the
  road surface where the DSM and the terrain model agree or where the reading continues the ramp from the deck outwards.
  Without the file the old way runs (flat-topped 3D structure blocks, straight decks). Run fetch-dsm before prepare-extra.
- Do not judge a road reading by the lowest or the median cell: `dsmRoad` takes the height most cells across the lanes agree on
  (cars and tree crowns are above, the bank beside the road below).
- Robots for what Martin saw at Pärnu mnt / Tehnika (10 Dec 2026): (1) `clash` in scripts/sweep/probe.js: rays down every 4 m
  over the middle and both lane edges of every car road; a scene mesh (building, parapet, gate arm) 0.5..2.3 m over the lane
  is a find, tagged with its scene branch. (2) `python3 scripts/sweep/wave-check.py`: decks and footbridges off a 30 m quadratic
  by over 0.6 m (`wave`) or too steep -> .cache/sweep/waves.json. (3) `python3 scripts/sweep/neardeck-walks.py` -> public/walkfix.json:
  base map squares / islands / footways (types 1 2 5 6, under 200 m2) within 8 m of a deck slab and lying mostly on ground car
  lanes, plus hand entries (`HAND`); roads.js `walkFix` drops them when the chunk's `chk` matches (after the deckext patch) and
  paints the class map under them asphalt (`c.walkGone`). Redo after a map rebuild. cars-on-walk.py (cars on pavement read off
  the photo) is a prototype: too many false finds to fix from.
- Big roads (kind 1) get a last pass that rounds every corner in the surface to 1.5 % per stretch. `BRIDGE_REPORT=file` lists
  every road bridge with its worst corner (`kink`, with the place), grade, headroom, piers and a height profile (`prof`).
- roads.js `deckX`: a slab edge more than 4 m beyond the carriageway on a side that is not joined is a misreading (the twin
  bridge, trees, a ramp; 9 m "footways" at Haabersti): the game draws a 0.9 m concrete edge there instead (7 Dec 2026).
- Deck width: `r.ext` = [ left, right, joined left, joined right ] of the way direction, the slab edge found on the DSM (two
  ways on one slab meet in the middle, no parapet there). It is piece[ 13 ] of a deck piece; roads.js draws the slab, a footway
  on a kerb where the slab is over 1.1 m wider than the carriageway, the parapets, and makes the whole slab driveable.
- Piers are planned in prepare-extra (`planPiers`), never guessed in the client: rows stand only where nothing passes under the
  deck (car roads with 0.45 m of kerb, footways, rails, junction mouths), in the median or verge, turned along the road below.
  Road decks: chunk `pr` (7 numbers a row: x, z, direction, half length, foot, underside, wall), drawn as round columns under a
  cross beam and solid (`roads.barrier`). Railway viaducts: prepare-extra writes into src/structures-data.json `p` (rows),
  `y` (deck height at both ends from the DSM) and moves an abutment out when the game's carriageway would run into it (`w`;
  `o0` keeps the outline as mapped). So prepare-extra changes src/structures-data.json: commit it with the map.
- The ground beside streets (7 Dec 2026, Martin: "the abutments' banks come out onto the road"): the base map's carriageways,
  medians, islands and footways within 6 m of a street are wider than the street raster, and past the raster the ground rose with
  its 12 m blend, so the banks under viaducts came out over the drawn lanes and the asphalt laid on them climbed. roads.js `AM`:
  those polygons are sources of the ground shaping too (nearest street's level, 18 m reach, not on walled streets) and the blend
  starts 1.2 m beyond their edge (`pad`).
- Streets under a deck are hidden from the lidar: they are laid straight between their measured neighbours, then cut down for
  headroom (4.6 m under a road deck, up to 6 m below the neighbours when the deck is measured; 4.5 m under the underside of a
  railway viaduct, rising at 6 % at most). `BRIDGE_REPORT` must show no `clear` under 4.5.
- structures-data.json also gets `g` (measured lying on the ground and without track: the game builds nothing) and `s` (the
  streets within 125 m, [ half width, x, z, ... ] each: the viaduct's banks are never heaped onto them; the game cannot ask its
  own street raster, a viaduct may be built before the streets around it are loaded).
- Railway viaduct materials are plain Lambert colours; with a canvas texture as `map` the decks drew black.
- The base map is drawn from above, so under a deck it shows the deck. prepare-extra cuts every base map surface along the
  slabs of all decks that are off the ground ("base map pieces cut along a deck"); under them the street is drawn from its way.
- Checks (vite on :5173): `python3 scripts/bridges/drive-check.py "x,z,radius" ...` (game coordinates, one or two places a
  call: the software renderer is slow) drives every lane under the decks (nothing solid within 0.7 m at bumper height, 3.2 m
  of headroom) and every deck at 0.5 m steps (no step over 7 cm, no hole). `scripts/bridges/view.py PREFIX "x,z,dist,az,el"`
  takes pictures from any angle, `plan.py x z R out.png` draws roads, slabs and pier rows from the chunk files,
  `profile-plot.py report.json out.png <way ids>` plots height profiles from the bridge report.
- `window.__game.loadBudget = 400` lets the software-rendered test browser build chunks at full speed.
- Footways on decks and tram beds (10 Dec 2026, Martin: the Pärnu mnt viaduct is wrong all along): a deck's spare slab is a
  footway on a kerb only under 3.4 m wide, so the viaduct's footways and cycle path drew as asphalt shoulder. src/deckwalks-data.json
  (`python3 scripts/bridges/deck-walks.py <osm.pkl>`: 40 OSM footway / cycleway bridges lying beside road decks) makes such a band a
  footway whatever its width (roads.js `walkNear`). Tram tracks on a bridge (deck pieces with w[ 10 ]) are laid on the concrete
  `verge` material, not road asphalt.
- Bridges made longer without a map rebuild (10 Dec 2026, Pärnu mnt viaduct: lidar says ~460 m, the map's deck was 315 m,
  the rest stood on an embankment): `python3 scripts/bridges/extend-decks.py <smooth.json> <dtm.tif>` writes public/deckext.json,
  a patch roads.js lays over the chunks it was made for (`deckExt`; `chk` = piece count + first way id and point, so a new map
  version skips it). The road pieces past the deck ends become deck (sub-pieces of two segments, slab edges halfway to the
  neighbour, the outer room as on the old deck) up to the abutment vertex where road - lidar ground is ~2.5 m (`BRIDGES`), the
  tram tracks get one deck piece each, rails there ride on it, pier rows every ~20 m clear of streets below, the base map's
  surfaces / raised pavements / fences under the new slab are cut away, the embankment's retaining walls end at the abutment
  with one end wall across it, joint caps and ghosts become deck. The embankment there was the streets' own ground shaping, not
  the terrain: taking the road off the ground raster takes it away; `cx` (rows like the walls' `c`, added in prepWalls) only
  evens the rest to the 1 m lidar terrain. smooth.json = world.smoothAt on 1 m cells round each end (scripts/walls/probe.py).
  Guard rails and other raceway things on the new slab stand on the deck (`roads.deckOnly`, only inside the patch's `slabs`).
  Joint caps (`jc`: x, z, r, y, SURFACE) are left alone: their fifth number is the surface (1 = setts), not the level.
  Footway / cycleway bridges OSM maps beside a road deck (the deck's own sidewalks, `walkNear`) are dropped from `d.d`:
  as footbridges they read their heights off the lidar beside the deck and waved 8 m up and down (Pärnu mnt, 10 Dec 2026).
  Map buildings that stand up through a deck are cut by open boxes in src/deckcuts-data.json (world.js passages).
  `?nodeckext` in the URL shows the map as built. Checked: drive-check.py at both ends (no steps, holes or new blocks), pictures.
  Redo after a map rebuild (or put the deck extents from DSM minus DTM into prepare-extra and drop the patch).

## Vertical walls: bastions, retaining walls, quarry faces, cliffs (8 Dec 2026)
- Martin (picture of the car park under the Ingeri bastion, Komandandi tee / Kaarli pst): "there is no gentle hill here but a
  vertical wall, find all such places and fix them". Cause: the game's ground is the 5 m terrain smoothed over about 15 m
  ([ 1 4 6 4 1 ] twice), so a wall of 10 m was a bank 30 m wide, the car park at its foot climbed 3 m up it and the top lay 4 m low.
- Three steps, all in scripts/walls (cloud session: downloads from geoportaal.maaruum.ee work with curl, not urllib):
  1. `python3 scripts/walls/fetch-dtm.py <dtm>`: the 1 m lidar terrain (`dem_1m_geotiff`, 38 sheets of 5 km, 2.4 GB, 3 min).
  2. `OSM=<all.pkl> python3 scripts/walls/find-walls.py <dtm> <walls.json> [debug folder]` (1 min; all.pkl from
     scripts/drift/osm-all.py): a wall is a line of lidar cells steeper than 45 degrees whose whole rise (1.5 m or more) is
     steeper than 49 degrees; skeleton, each point moved to the middle of the face. Dropped: across a carriageway (along one it
     stays: the map's centre line lies a metre off), at bridges, tunnels, the map's own `rw` walls and the Laagna cutting, in
     water and at the sea, on the ports' flat quays, at the shopping centres, the song stage and Vabaduse väljak's own ground,
     with a building at the foot of most of its length (the lidar's ground round a house that stood in its building pit), and
     scraps of natural cliff under 18 m. 1 115 walls, 37.8 km (Toompea and the bastions, the klint, Väo and Harku quarries,
     Rannamõisa, car park and ramp walls). The debug folder gets a picture per square kilometre: look at it after any change.
  3. `python3 scripts/walls/build-walls.py <dtm> <walls.json>` (5 min) -> public/walls (index.json + 222 packs, 9 MB, 1.9 MB
     gzipped). Per 1 m cell near a wall: C = ( lidar ground smoothed like the game's but never across a wall ) - ( the game's own
     smoothing applied to the same lidar ground ), so only the walls' share is corrected; where the lidar and the map's terrain
     disagree (a quarry dug deeper since) nothing moves. Do not subtract the game's terrain itself: that "corrected" a service
     road by the Väo quarry by 4 m. Road points of the map that lie on a wall line move 1.8 m off it (`m`).
- Game: src/walls.js + roads.js. A chunk's `c.tw` holds the correction (C, with one cell of the neighbours round it so chunk
  edges agree), the segments and per cell the segments near it. The shaping of the ground runs on terrain + C (`TC` in
  buildSteps), `sampleW` reads a raster without mixing the two sides of a wall (adjAt, visAdjAt), ground streets take the
  corrected terrain's height where C is 0.6 m or more (`liftData`; along a car road the change is at most 8 % and a piece's
  ends stay), surfaces and kerbs are not drawn across a wall (`wallCut`, Builder.polygon's fifth argument), street cells
  beyond a wall are not street. `buildWalls`: the 5 m ground mesh is masked within 7.6 m of a wall, a 1 m ground cut along
  the wall line is laid there with the ground's own material (`world.groundMat`), the face is limestone (flag 1: bastions,
  cliffs, anything of 3.5 m or more) or concrete, with a 0.8 m parapet unless the face is natural (flag 2: the car can go over
  the edge), solid through `c.rwb`. Chunks with walls and no street are listed in index.json `bare` and loaded all the same.
- jolt-vehicle.js `tyreGround` ignores ground more than 0.9 m above what is under the wheel (the top of a wall a metre ahead).
- world.js `cullTrees` waits for the street chunk to be shaped: beside a wall the ground under a tree moves by metres.
- Checks (vite on :5173): `python3 scripts/walls/check.py [x,z ...]` rolls every car road round the walls (steps over 12 cm,
  a wall's slab where a car drives) and counts wall segments without a step; it must print 0 steps and 0 solid, except the
  18 level changes inside the Ülemiste car park garage and the two old steps at 7173,-733 and 456,-828 that were there before.
  `python3 scripts/walls/probe.py "x,z" "<js>"` teleports and runs a script in the page (g = window.__game).
  Pictures: scripts/bridges/view.py "100,392,55,45,18" (the Ingeri bastion over the car park).
- Run find-walls and build-walls again after every new map version (the masks and the road points come from public/city).
- Known: the top of a wall follows the ground behind it (no levelled coping); natural cliffs are found in pieces (Rannamõisa);
  on a chunk's edge the fine ground of two chunks can differ by a few centimetres.

## Railway viaduct pier rows clipped to the deck (15 Dec 2026)
- Robot 4 (10462,-1249, the Rail Baltica viaduct by Ülemiste-Väo): the planned rows (`p`) run along the street below, so on a
  skew crossing of a narrow deck they were up to 29 m long and stood as dark walls far out from under the 5 m slab; from the
  street the viaduct read as one solid block. src/structures.js now keeps only the part of a row inside the outline (0.3 m in
  from its edge, rows under 1.5 m dropped). 15 of 41 rows got shorter, one (1452,-1332, outside its outline) is gone.
  Checked: view.py before / after, drive-check.py 10495,-1240,90 the same as before, npm test.

## Tunnel mouths and twin tubes (Kaardipatrull, 15 Dec 2026)
- The only car tunnel on the map is Ülemiste (ways 7533 / 7537, two one-way tubes under Tartu mnt). Mark mxoimzmw: a base map
  carriageway piece reached a few metres past the portal and, draped on the ground, climbed from the floor over the roof as a
  grey ramp filling the opening. roads.js `inMouth` / `areaCut`: an area piece within 2 m of a tunnel where the ground lies
  1 m+ over its floor is cut (edges tested like `wallCut`). Commit 1cb2166.
- `tunGap`: a second tube at the same level within 10 m of a tube's side makes them one box (aerial photo: one 24 m portal):
  the roof reaches halfway over the gap, the head wall (`d.tm`) spans both, a concrete face closes the gap at the mouth; the
  head wall is drawn at a twin mouth even where the ground is low. Commit bdd9c66.

## Hand walls: walls find-walls misses (Kaardipatrull, 15 Dec 2026)
- Mark mxoilvoy (1393,1958, Ülemiste, Espak's yard under the railway viaducts): the yard (31 m) stands on a curved retaining
  wall over the street (25 m); find-walls kept only its top 9 m (dropped at the bridge), the map's own `rw` along the yard's
  north-west edge ended 6 m short of it, and between them the yard's paving lay on a smoothed bank as a grey mound.
- scripts/walls/hand-walls.json: walls kept by hand ({ id, h, why, p: [ [ x, z ], ... ] }, high ground on the left as in
  find-walls, i.e. ( px - ax ) * dz - ( pz - az ) * dx > 0 on the high side; `wild` for a natural face). build-walls.py reads
  them in every full build; their segments carry flag 4, and within 14 m of one (none from 22 m) the correction is applied even
  beside a bridge or other `built` mask.
- `python3 scripts/walls/patch-walls.py <dtm> Ekm,Nkm ...` rebuilds single tiles without walls.json: the walls already in the
  packs plus the hand list (one 5 km DTM sheet is enough, scripts/walls/fetch-dtm.py names them). `CHECK=1` leaves the hand
  walls out and must report no difference to the packs (it did for 543_6586 and 543_6587).
- Before adding a hand wall look at the map's own `rw` there (chunk `rw` rows): a hand wall beside an `rw` gives a face with no
  step (check.py `no step`); so does one where the map draws the edge elsewhere (Espak: the map's yard edge south of z 1981 lies
  4..6 m east of the real one, the hand wall stops there). Checked: pictures from the mark's camera, check.py 0 steps / 0 solid,
  `no step` 8 -> 7 segments round the yard.

## Gaps in walls closed from the lidar (Kaardipatrull, 15 Dec 2026)
- Mark mxoqqo19 (1344,1931, Ülemiste, Peterburi tee by the Depo car park): the car park (30 m) stands on a continuous
  retaining wall over the street (25..26 m, aerial photo 2023: one concrete wall along the car park's edge). find-walls kept it
  in pieces with 10 m and 23 m gaps (the 1 m lidar smears the face over 2..3 cells there, the 49 degree test fails), so the
  18 m piece between them stood alone as a grey rounded slab beside the road and the rest was the game's smooth bank.
- `python3 scripts/walls/close-gaps.py <dtm> [WRITE=1]`: where a wall of the packs ends and another begins within 25 m along
  the same line (25 degrees, same high side), nowhere on a carriageway, water or a `built` place (terr.masks), and the lidar
  shows a step of 1.5 m+ every metre along the gap (one metre in eight may miss, never two in a row), the gap goes into
  hand-walls.json as `gap-<x>-<z>`, its points on the face read from the lidar. `stone` (new hand wall key, build-walls.py
  `segs`): limestone only where both pieces are. Then patch-walls.py on the tiles it touches (+80 m). Run it on the original
  packs: once patched, the gaps are walls and it finds nothing. 97 gaps on the map, 55 packs.
- Checked: pictures from the mark's camera (slab gone, one wall), check.py at the mark, the Ülemiste ring, Iru and four more
  places: 0 steps (the garage's known 18 at 2976,1286), 0 solid; `no step` 4 -> 4 at the mark, 7 -> 5 and 11 -> 14 elsewhere. npm test.

## Twin viaducts keep their gap (map health scan, 15 Dec 2026)
- Find -5263,1536 (box -11_3, 96 m2 of asphalt 7.5 m over the lidar; mark mxmcvlc9 "viadukt nihkes" at Haabersti): the two
  one-way Paldiski mnt viaducts (16146 / 16353) are separate slabs 1..6 m apart (lidar, photo), but roads.js's gap filler
  ("close the gaps of up to 6 m between their decks") laid a deck-high asphalt floor over the gap and left out the parapets.
- roads.js `SLABS` / `markSeen`: beside a measured slab edge (w[13], not joined, not cut back by deckX) up to 6 m out, the filler
  closes only a crack of up to 2 m (a slab the lidar read a little short); cells inside any measured slab or 2 m past its ends
  (a chunk seam) are never held open. 16 boxes have such twin decks (Haabersti, Iru / Väo 9250..9750,-750, Pirita tee 5250,-3250,
  Rannamõisa / Tabasalu z 13250..13750 and others). The first version without the slab test opened a seam hole on the Tabasalu
  bypass deck (-5999,13615): the lock caught it (box -12_27, 0 -> 14 m2).
- Checked: scan.py lock on all 16 boxes (bad 353 -> 244, 416 -> 297, 395 -> 307, 21 -> 0, 12 -> 0, none rose), drive-check at
  Haabersti (blocked 10 = the known rampOffGround joint, 0 steps, 0 holes) and 9750,-750 (same as before), pictures, npm test.

## Medians on a walled bank drawn at the bank's level (map health scan, 16 Dec 2026)
- Find 2716,1356 (box 5_2, 170 m2 of paving 5.8 m under the lidar): two one-way ramp carriageways (8.1 / 8.2 m) share one bank
  with map `rw` walls on both outer sides. The ground mesh inside a walled street lies at the walls' foot (c.vadj), and areas
  were draped on it with visAdjAt( cut ), so the median and islands between the carriageways lay at the foot in a 5.8 m slot.
- roads.js: the band pass keeps `corrW` (within 1.5 m of a wall line) and `corrS` (a cell inside two walls facing each other,
  angle over 2.3 rad apart); visAdjAt( cut ) takes the physics `adj` on corr 1 cells with corrS and not corrW. Tried first and
  dropped: every corr 1 cell (a lower street's surface over the wall line stood up the face as a slanted sheet), and "a street
  within 4 m" (patchy median; with V cells counted it lifted the car park at Laagna tee's west end, 2980,153).
- Lock: 18 boxes with the most walled banks scanned again: 5_2 751 -> 423, 0_4 150 -> 90, 10_-1 686 -> 668, none rose
  (5_0 and 11_-1 read 1290 / 1070 with and without the change: the old stored values were from older code). Pictures before /
  after (slot gone, no sheets), npm test. Physics is unchanged (visAdjAt only feeds drawn surfaces).

## Railway bridges by hand: Rohu tn under the tracks (Kaardipatrull, 16 Dec 2026)
- Mark mxjji28q (Martin, -823,65, "veadukt puudub"): Rohu tn (ways 3013, 3014, 278, one way) goes under the Tallinn - Tapa /
  Paldiski tracks in a cutting (1 m lidar: street 8.4..9.1 m, top of the tracks 14.4 m, deck ~29 m along the street, opening
  ~13 m). OSM has no bridge or tunnel there, so the map ran the street up over the six tracks on a level crossing at 12.9 m.
- src/structures-hand.json: railway bridges the map has no outline for, same format as structures-data.json (o, r, s, y),
  read by structures.js (deck, abutments, tracks) and roads.js (ground under the outline at street level, as for the map's own
  railway bridges). prepare-structures.mjs never writes it. roads.js `handRails` cuts the land rails (`d.r`) at a hand outline,
  as the map build does for its own bridges. The outline here: a rectangle round the deck read off the lidar (u along the rails
  +-6.5 m, 30 m along the street); `r` = the land rails clipped to it.
- Street heights: src/way-levels.json (way-levels.py) can now take several ways as one chain (`[ ids ]`, the profile stored
  under each), `deck` spans where the lidar has the bridge (heights straight between the portals), `median` (5-point median of
  the lidar, against parked cars and trees) and `rows` (a profile by hand: service road 18093 down the cutting's side).
- Checked: pictures before / after (bridge, rails cut, street in the cutting), world.height along the street within 0.1 m of the
  lidar, drive-check.py -822,64,70: 0 blocked, 0 low, 0 steps, 0 holes; npm test.

## Map retaining walls where there is a grass bank (Kaardipatrull, 16 Dec 2026)
- Mark mxjl05of (Martin, -823,4609, Pärnu mnt by the car park: "siin ei ole silda, ainult sile tee"): a 22 m concrete face, 3 m
  high, stood at the road's west edge like a bridge abutment, and a 1.3 m one in the median inside the lanes 20 m east. Both are
  the map's `rw`; the 1 m lidar and the 2023 photo have grass banks (39.6 -> 42 m over 5 m; the median a swale rising 1 m over 8 m).
- roads.js `NO_WALLS` (boxes x0, z0, x1, z1): an `rw` segment with both ends in a box is dropped at load, before any shaping.
  Drop both sides of a walled street together: with only the cutting-side wall left, the street's cells stayed "walled" (corr 2)
  and the 5 m ground was cut away past the road edge (sky through a gap).
- A map-wide test of all 667 `rw` segments (4.8 km) against the 1 m DSM across the wall (scratch, not in the repo) was too noisy
  to act on (walls a few metres off the line, trees); a real rule needs the 1 m DTM (walls/fetch-dtm.py) and the photo.
- Checked: pictures from the mark's camera and two more angles (walls gone, no gap), walls/check.py -815,4640 the same as before
  (6 old steps at -1035,4846), npm test.

## Inside a tunnel: lit wall panels, lamp rows, no slits (Kaardipatrull, 16 Dec 2026)
- Marks mxn6q5qp ("tunnel ei ole reaalne") and mxoinj4y (Ülemiste tunnel, 1650..1675, 1730..1775): the tunnel box lies in the
  sun's shadow, so its grey walls and roof came out near black, one thin white strip on the ceiling. A real road tunnel is lit.
- roads.js tunnel pieces (type 2): `tunpanel` (light grey, emissive) wall panels 0.25..3.8 m over the floor, 0.08 m inside the
  structural wall and 0.4 m past each piece's end; `tunlamp` (unlit) two rows of 1.5 m lamp fittings every 4 m under the
  roof at +-min(2.2, 0.55 half width), in place of the old `mark` strip; the box itself slightly lighter (emissive 0x403f3a).
- Walls run on `mitred()` offset lines: a wall offset square to each segment left a slit on the outer side of every bend,
  which showed the sky as a thin pole of light in the wall.
- Checked: both marks' cameras before / after, both portals from outside, W.ground along both tubes at three offsets
  (max 0.044 m per 0.5 m, headroom 4.93 m), npm test. The jump of mxoinj4y did not reproduce (as on 15 Dec).

## Level crossings the map built as bridges (map health scan, 17 Dec 2026)
- Find -317,2783 (box -1_5, 130 m2 of asphalt 5.2 m under the lidar, Kitseküla): the street crosses the Tallinn - Keila tracks on a
  level crossing (2023 photo: crossing panels, cars on the tracks; 1 m lidar: the street at the tracks' level, 24.6 m), but the
  map built a railway viaduct there (structures-data.json, deck 24.4 m) and dug the street under it to 18.8 m, and the small
  junction west of it 1.5..2.5 m down with it.
- src/structures-hand.json `lc` ({ id, why, at, rails }): a map bridge whose outline holds `at` is not built (structures.js; roads.js
  `levelCrossing` also leaves it out of the ground shaping), and `rails` ([ ax, az, bx, bz ] from the end of a land rail the map
  build cut at the outline to the next one) join the tracks across the street (roads.js `crossingRails`). Street heights:
  way-levels.py `LC_ROWS` (21 ways, 5 x 5 m p10 of the lidar; the mini roundabout's nodes on its treed island held at one level).
- roads.js `levelShift`: a junction disc / cap takes the shift of the nearest fixed way, not the first listed (where several fixed
  ways meet at different shifts the first one left 1.1..1.6 m steps).
- Lock: -1_5 bad 1042 -> 883; walls/check.py -320,2785 22 -> 22 steps (max 0.41 -> 0.44, both at the mini roundabout's discs);
  Pidu -4454,5629 7 -> 7; the car stands upright at four points on the new street; pictures before / after; npm test.
- Left: the yard north-east of the crossing (-285,2777) is flat at 21.2 while the street climbs to the crossing; its paving is shaped
  to the street (1.8 m over the lidar, was 0.9). Other bridges in structures-data.json may be level crossings too: a candidate is a
  railway bridge whose streets were dug under it while the lidar has the street at the deck's level.
- This place is the Tondi viaduct, not a level crossing: see "Tondi viaduct" below (18 Dec 2026). The `lc` entry and `LC_ROWS` are gone.

## Decks that lost their footway or hard shoulder: widedecks (map health scan, 18 Dec 2026)
- Find 1564,12793 (box 3_25, 82 m2 "gap" beside a motorway overpass, 7.9 m down): not a gap between two halves but the bridge's cycle
  path. `deckX` (7 Dec) takes a slab edge over 4 m past the carriageway for a misreading and draws a 0.9 m edge; the footway bridge
  OSM maps there is left out as "the deck's own footway" (`walkNear`), so the path was nowhere and the piers stuck out bare.
- `python3 scripts/bridges/wide-decks.py` (1 min, lidar sheets in .cache/dsm) reads the 1 m lidar across every such side again and writes
  src/widedecks-data.json, keyed by the deck piece's first point: kept when the slab is flat to an edge with a 2.5 m drop, or when OSM
  maps a walk in the band. 44 deck pieces on the map (81..127,1790..2000, the Laagna overpass at 3307,150, 9920,-1000, the overpass over the rail
  yard at 5755,1600, 8075,9060 ...). Readings that run into the ground or a twin deck are still cut. `HAND` in the script holds one reading by hand.
- `deckX` returns Y[ 4 ], Y[ 5 ] = the walk's line from the centre (the band is drawn as hard shoulder up to 1.9 m short of it, then the raised
  walk) and Y[ 6 ], Y[ 7 ] = measured, so the gap filler keeps off that edge as it does for other measured slabs (SLABS).
- Checked: 33 boxes before / after (5 238 -> 5 045 m2 bad, none rose; 3_25 82 -> 0, 17_13 54 -> 0, 27_-4 29 -> 0), drive-check at
  1566,12785 and 5760,1600 (0 / 0 / 0 / 0), pictures of 8 bridges, npm test. Redo wide-decks.py after a map build.

## Two walls find-walls left out, and the garage under the lawn (map health scan, 18 Dec 2026)
- Find -3518,-2734: a car park (6.4 m), a lane over it (9.3 m) and a lawn over that (12.1 m), with a retaining wall at each step (1 m
  lidar terrain, 2023 photo). hand-walls.json `kopli-carpark-lower` / `-upper`, patch-walls.py on 538,6591, then `crisp.py build` again
  (its zone there takes the walls' correction off the nodes first: rebuild it after every patch-walls run beside a zone).
- The lawn is the roof of an underground garage the map has as a house (top level with the ground behind): it lay in the lawn with
  a photo roof. Cut out whole with a prism in src/deckcuts-data.json (`P`, top 1000). patch-walls.py needs `pip install rasterio`.

## Hand tunnels: pedestrian underpasses you can go through (map health scan, 18 Dec 2026)
- Find -1413,3690 (Tammsaare tee by Selver, Martin's decision of 15 Dec: underpasses must be real): the map has the two road decks
  (40594, 40596) and nothing under them. `src/hand-tunnels.json` ({ id, why, w, h, p: [ x, z, floor, ... ] }, all in one chunk; floor
  heights off the 1 m lidar, the ends at the game's ground there): roads.js `handTunnels` puts a tunnel piece (kind 3, type 2) and
  its two mouths (`d.tm`) into the chunk, so the road tunnel's box, lamps, raster, walls and ceiling all apply. `d.tunH` / `c.tunH`
  = the chunk's clear height (2.3 m there; 5 m, as before, for road tunnels).
- What a low underpass needed besides: driveY asks for the tunnel before the deck (the deck counts from 1.5 m under it); the raster
  ends square at the mouths; the 5 m ground is masked a cell wider; base map areas, raised pavements and kerbs are cut on its
  floor (`inMouth`, `emit`, the ring kerbs); an asphalt apron lies along the walls and before the mouths, a sill under the floor's end.
- Checked: ground along the axis and 1.7 m off it (0.1..0.2 m per metre at the mouths, no step), solid only at the walls, the deck above
  unchanged, drive-check 0 / 0 / 0 / 0, box -3_7 144 -> 137, Ülemiste's road tunnel box 3_3 487 -> 487, pictures from both mouths and inside.
- Open: the real one has an open slot between the carriageways and stairs; the pedestrian tunnels under the Ülemiste roundabout
  (651,2017) can be built the same way.

## A hand tunnel under an embankment: `cover` (map health scan, 18 Dec 2026, late evening)
- Find -3374,5216 (box -7_10): the pedestrian and cycle tunnel under the main road on its 6 m embankment. The map has the paths and no tunnel, so their asphalt climbed the
  bank and lay across the lanes. One more entry in `src/hand-tunnels.json` with `"cover": 1` (no road deck over it, but earth): roads.js closes the ground that is cut away
  round the box with a grass lid (over the roof, down both sides), a wing wall under the lid's end at each mouth, and the floor reaches the walls.
- What the mouths need: (1) `scripts/terrain/zones.json` mode "low" at both (the 5 m terrain slopes through the pit before a mouth); (2) the paths before the mouths are no
  ground source (`AM_SKIP`, filled from `cover` tunnels: they carried the road's level down to the mouth, +2.5 m); (3) `python3 scripts/walls/drop-walls.py` takes walls.js walls
  across a mouth away (it had the real portal's wing wall as a wall across the path), then `crisp.py build` again. (4) The end points where the game's ground meets the floor: read
  `world.heightSmooth` along the axis, the mouth may stand a few metres further out than the real one.
- Checked: ground along the axis and 1.5 m off it every 0.5 m (no step over 0.1 m on the axis, 0.24 m beside the wall), the Selver tunnel unchanged, steps.py 1 -> 0, box 72 -> 18, pictures. Not driven with physics.

## Sunk ramps into underground garages (map health scan, 18 Dec 2026)
- Find -3267,4583 (Kadaka, the garage under the lawn and its roof): six concrete ramps, 9 m wide, 2.5..3.2 m down between walls to a
  pointed end, lay level with the lawn (the 5 m terrain cannot hold them; walls.js had half a wall round two of them).
- `src/garage-ramps.json` ({ id, p: outline, convex, first two points = the open mouth, y: [ metres in from the mouth, floor, ... ] }, off the
  base map's outline and the 1 m lidar). A new ramp is one more line. `src/pits.js` is the geometry only (no three.js):
  `Builder.polygon` cuts the base map's areas exactly along the outline (`outside`), `dropWays` takes the map's way down the middle, its ghosts and
  end discs out of the chunk data, `clearAt` keeps props, fences, trees and parked cars off it and 5 m before the mouth.
- `src/garage-ramps.js` (built within 500 m): floor hooked into world.ground / surface (eases off the street over 4 m), walls and a 1.05 m
  railing (solid), three vent shafts, the ground strip between the outline and the masked 1 m cells, with an underlay 8 cm down.
- public/walls/w_538_6584.json: the 13 half walls there are taken out of the pack by hand (patch-walls keeps that; after a full build-walls
  roads.own skips them, but their terrain corrections return).
- Checked: the car driven down, stopped by the end wall and driven up again on three ramps with the game's physics; ground profile on all six (no step over
  0.19 m in 0.25 m, at the mouths); walls/check.py 5 steps before and after, box -7_9 319 -> 0 m2 (the concrete floor is not a class the scan counts: its heights
  are the lidar's own). Not known: where the garage doors are, so the end is a plain wall.
- Two more the same morning: the ramp into T1 Mall's car park in the median of Peterburi tee (`t1-mall`, 2959,1290) and the lane down between the garage
  rows south of Laagna tee (`laagna-garages`, 3966,-126). Options in the json: `vents` (shafts), `door` (a shut roller door in the end wall, metres high),
  `bare` (between house walls: wide coping, no railing), `flat` (the map let the way sink before the mouth: kept at the mouth's level for 45 m).
  `dropWays` now cuts a way at the mouth and drops the map's `rw` walls at the cut; raceway.js leaves OSM guard rails out within 2 m (the ramp has its own).
  `python3 scripts/walls/drop-walls.py` takes walls.js walls and their terrain correction off every ramp (after build-walls / patch-walls), then
  `crisp.py build` (new zone mode "set": level ground at `cap` m, the blurred hollow round the T1 ramp). Boxes 5_2 416 -> 365, 7_-1 212 -> 74.
  Left: the paving on the T1 ramp's north side sags up to 1 m (the carriageway's retaining wall north of it makes a sunk band of the street).

## Chequered holes between twin decks; fences in the river (18 Dec 2026)
- Pirita tee bridge (5175,-3328): the median between the two decks was a chequerboard of holes, the river showing through and nothing to drive on. The gap
  filler (`fillers` in roads.js) looks three cells each way; on a gap just on that limit, slanting across the grid, only every second cell passed.
  Now a cell with filled deck on three sides closes too (up to 8 rounds), and the deck cells beside the filled ones get an asphalt sheet
  1.5 cm down, so the deck's drawn edge leaves no row of small holes. Checked: 6 boxes with twin decks unchanged, drive-check 0, pictures of 4 bridges.
- A yard fence or hedge panel standing in water (heightRaw < -0.35) is left out: a fence line crossed the river under that bridge.
- Open there: the real median is raised red paving with flower tubs, the game has flat asphalt.

## Slits with the sky in them on a walled cutting's floor (18 Dec 2026)
- Ülemiste trench (1862,1616): up to 1.5 m wide slits between the lanes and the median's paving. The 5 m ground is cut away on a cutting's floor
  (corr 2) and the base map's areas do not quite meet the ways there (a way tapering at a joint, or moved onto its lanes). roads.js lays a plain asphalt
  sheet 4 cm under the floor's level over every such cell that is not deep inside the ways' own asphalt; not in chunks with a rock cutting (`SH`,
  Laagna has its own floor strips). Boxes with such cuttings: none rose by it (8_-1 894 -> 905 is the same without the change: it dates from 17 Dec).

## Streets under a motorway the map has on the ground: way-tunnels (map health steps, 18 Dec 2026, afternoon)
- Three streets climbed over a motorway's lanes at grade (2..6 m cliffs on both sides) where they really pass under it: 9985,62 (way 17412), -10180,14030 (24560), 10482,-1234
  (4855, Maardu). The map has neither a deck nor a tunnel there. Found map-wide as two ground ways (kinds 1, 2) that cross with no shared node: of the 18 hits only these are real.
- `src/way-tunnels.json` ({ id, hold: the approach ways }): roads.js `wayTunnels` makes the way a road tunnel (type 2) with mouths at its two ends; `underWalls` takes the lidar walls
  (walls.js) out of the mouth and drops their shifts of the street's own vertices; `underLevels` puts the lidar heights back after `liftData`, which had lifted the street's end to the motorway.
- Heights: `python3 scripts/levels/underpass.py` (the lidar beside the road, straight between the portals) -> underpass-rows.json -> way-levels.json. The ends of 17412 are moved out
  3..5 m (way-moves.json): the motorway's bank lay over the mouths.
- Checked: both mouths of all three in pictures, no step and nothing solid in either lane through them, steps.py 3 squares, boxes 19_0 820 -> 526, 20_-3 232 -> 45; the third box's
  middle lies outside the game, so scan.py cannot load it. (20 Dec 2026) Over such a tunnel no 5 m ground is drawn, so a strip between two carriageways' ribbons was open down to the roof (-10181,14035, 1 x 12 m in the
  lanes): ground-gaps.js takes cells over a tunnel 4 m+ below too (`bare`), strips up to 2.5 m only: with the 4.5 m of other gaps the roof's edge at the mouths grew teeth. The tunnel's floor in `TOP` counts as nothing drawn there. Left: ragged ground beside the cut walls at the mouths, a grey lump of asphalt on the bank right of 17412's north mouth.

## Footbridges that sagged to the ground at their ends: foot-levels (map health steps, 18 Dec 2026, evening)
- Find 2283,12329: the end of the footbridge over the motorway lay across the lanes of the street beside it (2.3 m step). The map build eased every footbridge's ends onto the
  smoothed 5 m terrain, which has no 6 m wide bank, so the deck came down 1.5..8 m early. Worst: the footbridge over the Ülemiste rail yard (4478,1440) lay on the tracks (4.5 m step on a
  service road).
- `python3 scripts/levels/foot-levels.py find` lists footbridge decks 1 m+ under the lidar; a place goes into `PLACES`, the script reads deck and paths off the 1 m lidar -> `src/foot-levels.json`.
  roads.js `footLevels`: deck points take the line's heights; the paths up to it go to the raster as ghost pieces with heights (kind 6), so the ground makes the bank under them.
  Mode 'stairs' (a bridge up in the air at both ends): the mapped stairs hang on the deck's end as a slope, piers about every 18 m clear of roads and tracks (places not from the photo).
- Left out by eye: footways on a road's own deck (deckwalks-data.json, not drawn as bridges), the Vanasadam gallery, boardwalks under trees, 9888,-1070 (the path west of it is not in the map).
- Checked: steps.py 6 squares (-2.29, 4.49 and -0.85 m gone, none new), boxes 4_24 68 -> 0, 9_22 26 -> 0, 8_3 145 -> 141, 8_2 1007 same; ground profile up and over two of the bridges (no step over
  0.06 m, stairs slope 0.41 per 0.5 m); drive-check 0; pictures; npm test.
- Järve keskus (-1033,4846): the ramp down under the mall was a hump across the car park's lane. Now a sunk ramp (`jarve-keskus` in garage-ramps.json) with a shut door (open since 26 Dec 2026: places/jarve.md); new option `drop`
  (way ids that run on inside the house, with their `rw` walls), `NO_WALLS` for the rest of the map's walls there, crisp zones "set" at the yard's level. Box -3_9 337 -> 217.
- Same evening: a footbridge whose end lies in a street's lane takes the street's height there (roads.js `footEnds`, eased over 8 m; -10330,328 was a 0.4 m pit; about 25 ends map-wide within 1.5 m
  of the street). Single street rows by hand: scripts/levels/hand-rows.json (17138, 10617).
- Laagna tee's east end (6785,-634): laagna.py took power lines over a level verge for a 3 m rock face, which tore up the car park road behind it: 13 segments out (tree-walls.py `BANK`). Box 13_-2 320 -> 0.
- steps.py rolls from the car's own level now: from 3 m up it took a low ramp's deck beside a way for the way's road (about 15 false places).

## A road tunnel between two sunk ramps: T1 Mall (map health steps 2928,1345, 18 Dec 2026, evening)
- The road into T1's garage dives in a sunk ramp south of the Peterburi tee junction (x 2928, z 1404..1348, floor 34.8 on the lidar), runs under the junction and comes up in the ramp in the median (`t1-mall`, which had a
  shut door there). The map ran way 11036 over the junction and sank it 1.1 m at the ramp. Now: garage-ramps.json `t1-south`, and a tunnel between the two in hand-tunnels.json (no `h` = a road tunnel's 5 m).
- garage-ramps.json option `open` (metres): the end wall is a lintel over a tunnel's mouth, with jambs 0.8 m past the corners. The lane on top (11036) stays, 7.5 m wide and level: it closes the ground cut away round the box.
- Checked: ground profile and solids along the whole drive, three lines (no step over 0.11 m per 0.5 m, nothing solid), pictures of both mouths and the junction, steps.py 3 squares (the 5.6 and 0.85 m places gone, none new),
  boxes 5_2 369 -> 369, 6_2 83 -> 62, npm test.
- foot-levels.py `NETS` (18 Dec 2026, evening): every deck joined to a point goes up to the lidar, joints at one height, a free end near the ground eases onto it, piers where 3 m+ up. First one: the passenger gallery of
  Vanasadam (1291,-1212), 750 m that lay on the quay like a wall across the service ways. Box 2_-3 657 -> 623, 3_-3 210 (before: 210); drive-check 0.

## walls.js pushed a garage ramp's road over its own wall; 14 more sunk ramps (map health steps, 18 Dec 2026, night)
- find-walls read the closed end of a sunk garage ramp as a U-shaped wall across the way, and build-walls' `roads()` then moved the way's points to the wall's other side: up to
  11 m, neighbouring points to opposite sides (`m` in public/walls: 92 points over the map, 38 over 2 m). On the street that is a step of 0.4..1.4 m and a wall round a level lawn.
- 14 of them are cut as real ramps now (garage-ramps.json: Lasnamäe 5368,-1742 and 5523,-1711, Mustamäe -1888,3137 and -1889,4330, Nõmme -2715,4538, Haabersti -5490,2080, Laagna 3112,636 and
  3152,481, centre 25,1118, Kopli -3647,-2683, cellar -2384,3301): outline off the 2023 photo, checked over the 1 m lidar, floor = the lidar's p25 across 2.4 m every metre along the axis.
- `drop-walls.py` also puts the road points within 8 m of a ramp back (run it after every new ramp). Still pushed: curved or bent ramps (1895,832; 1553,1120; 307,1091; -5950,2620; -5482,2105:
  garage-ramps.json wants a convex outline), the ones under houses (1425,1014; 333,-1199). List them: the `m` entries longer than 1.5 m.
- `src/way-moves.json` has `cut` now ([ x, z, ... ] vertices at a way's end that are no road; `disc: 1` = its junction disc too).
- A wide slab (`w[ 13 ]`, or a deck ghost over 3 m half width) ends square, 2 m past its last point: its round end was a half disc up to 11 m across, unseen but driven on
  (the linkspan at 1250,-968: a 0.9 m platform in the port yard). roads.js `fillSeg` `flat`.

## Walls of the map that the lidar does not have: false-walls (map health, 18 Dec 2026, late evening)
- Found by a step at 2905,321: 1 m concrete walls stood across a level car park over Laagna tee's west end. The map build put a retaining wall (`rw`) wherever its street and the 5 m terrain
  beside it disagreed; the 1 m bare ground (fetch-dtm.py) is level across about 290 of the 986 segments. Most of those are real all the same (ramps between walls that the terrain model
  leaves out: Haabersti, 2748,1347, 62,2125), so the listing (`DTM=<folder> python3 scripts/walls/false-walls.py`) only says where to look: photo and surface model decide.
- `PLACES` in the script -> src/no-walls.json (segment middles) -> roads.js `falseWall`. 78 segments in six places: 2906,322; the car parks on both sides of Laagna tee 5491,-451 and 5554,-391 (the cliff's
  wall a second time, 8 m inside the car park: its asphalt was a heap of 7 m shards round it); the Väo quarry road 7377,169 (a wall and a 8 m pit between its two lanes); 4240,-50; the wood road -5470,5583;
  Peterburi tee by T1 2986,1269.
- A street with a real wall on one side and a false one on the other (2893,314): the whole width counted as a walled bank and the 5 m ground under it went down to the wall's foot, which showed as 9 m
  pits past the far edge. `d.rwGone` / `one` in the raster: only 2.5 m along the real wall go down there.
- Checked: 12 boxes none up by it (5_2 369 -> 321, 11_-1 392 -> 379, 14_0 12 -> 0), steps.py 8 squares 9 -> 8, none new; pictures of all places before / after; npm test.
- Added the same night: the service road through the Ülemiste rail yard (4451,1455): 50 segments on both sides of a road the lidar shows level with the tracks. 371,1071 has a real terrace: left.

## Curved sunk ramps (map health steps 1537,1104; 1770,-449, 18 Dec 2026, late evening)
- `src/garage-ramps.json` takes a bent ramp now: `l` and `r` = its two walls from the mouth down (as many points each), `h` = the floor at each pair (instead of `p` / `y`). src/pits.js makes one four-cornered
  piece between every two pairs (each must come out convex: cross products of its corners, one sign), joined open end to open end (`cont`, `next`); along a piece the metres run by the distances from its two open
  edges, so neighbours agree on the edge they share. `door`, `bare`, `drop` as before; `door` goes on the last piece.
- Eight: the centre 1540,1110; 1345,24; 1895,832 and 1770,-447 (both start under a house: only the open part is built), Kadriorg 2676,-480, Tõnismäe 297,1088, Haabersti -5952,2611 and -5475,2099. Walls off the
  2023 photo beside the 1 m bare ground (fetch-dtm.py; a sheet with both on a 5 m grid reads to 0.2 m). 1770,-447 was a pond: the sea's sheet (-0.14) fills any floor below it, so its floor stops at 0.0 (really -1.2).
- `half()` in pits.js lost a corner that lay on an edge's line within rounding, from both halves: small holes with the sky or sea in them at a ramp's bends (46 cells, also at the Kadaka ramps), gone.
- Checked: ground and solids along three lines down each (no step over 0.2 m per 0.5 m but at the two mouths under houses), pictures beside the photo, 10 boxes and 8 steps squares, npm test.
- Left: 4222,-58 (a ramp round a corner beside a second one, its walls are the map's), 1425,1014 and 333,-1199 (under houses).

## Tondi viaduct: the street goes under the railway again (18 Dec 2026)
- Find -327,2789 (Tondi tn / Kotka tn). The map build already had the railway deck (structures-data.json, outline 14 x 49 m, top of
  the tracks 24.4..24.9 m) and had dug Tondi tänav under it to 18.8 m on a 6 % ramp. On 17 Dec that was read as the Kitseküla level
  crossing and undone (`lc`, `LC_ROWS`): the 1 m lidar and the 2023 photo still show the old hump, because the viaduct opened in
  November 2024. Two 51 m flyovers were slid into the old track line, so the deck height stands; cars, bikes and people pass underneath.
- The client no longer hides that deck or lifts the 21 ways back onto the hump. The land rails stay cut at the outline; the deck
  carries the tracks. No new map build. Roundabout arm 39975 overlapped 19980 while already 0.3 m lower (a 15 cm seam at
  -353,2802): it stays with 19980 until that way ends, then takes the ramp.
- The published 1 m surface model still has the hump, so a lidar scan of the underpass floor will keep reading it as low. Drivability
  is steps.py and drive-check, not that scan.

## Eleven more sunk garage ramps, found from the bare ground (map health, 19 Dec 2026)
- `bare-ways.py` (streets.md) prints lanes that end 0.9 m+ down as `sunk`; KIND=3 near the city gave about 40, all real ramps on the photo that the game had level with the yard. Cut now: center 1549,1224;
  Mustamäe -2600,3823; -3030,3605; -3795,2884; -2602,3722; Nõmme -1536,4368; Kadaka -4121,4559 and -3901,4499; Kristiine -1819,1034; Õismäe -6220,3677; Tehnika -1055,548. Outlines read off the 2023 photo with the
  1 m bare ground written on it every 2 m; drop-walls.py after it.
- Checked: ground along each (from 12 m before the mouth to the end wall, no step over 0.21 m per 0.5 m), pictures of all, steps.py 8 squares (no new place), their boxes none up. The car was not driven down.
- Left, same list: 127,-1015; 1407,1300 (stadium tunnel); 4122,-736; -869,4434; -1861,2996; 1429,1014 and 5,868 (the way comes out of a house); -2693,4021; -4981,2054; -4272,3006; -1928,4640; 447,800; 4143,17.

## A wall's ground correction lifts only streets whose own height is wrong (map health lanes, 19 Dec 2026)
- `liftData` (walls.js) gave every street point where the terrain is corrected by 0.6 m or more the corrected terrain's height. That was for aisles the map laid on the smoothed bank; since then the streets were laid on the
  1 m bare ground, and the correction moved 928 right points 0.3 m and more off it (Peterburi tee 7996,-847: 35.65 -> 36.12, a 0.3 m jump in the lane).
- Now only the points in `src/wall-streets.json` (own height 0.4 m+ off the bare ground, 603 of 3 269 points beside walls) take it. `DTM=.cache/dtm python3 scripts/walls/off-streets.py` writes it: run it after way-levels.json
  changed beside walls. Test: invariants.mjs block 3.

## The west: railway viaducts and the klint (19 Dec 2026, night)
- Viaducts: `node scripts/prepare-structures.mjs <cache>/west.osm out.json` (plain XML now, out file as argv 3), then prepare-extra with
  `STRUCTS=out.json` and the west's CITY_OUT (heights, piers, streets round; it writes STRUCTS, never src/), then
  `python3 scripts/bridges/merge-structures.py out.json`: 4 railway bridges in Keila and south of it added (no game street under them).
- Walls: `BOX=499,6556,526,6595 python3 scripts/walls/fetch-dtm.py <cache>/dtm1` (33 sheets, 2.1 GB), `python3 scripts/drift/osm-all.py
  <cache>/west.osm west-all.pkl` (plain XML now), `OSM=west-all.pkl python3 scripts/walls/find-walls.py <dtm1> walls-west.json - 499 6556
  526 6595` (369 walls, 19.6 km: Türisalu pank 26 m, Pakri and Leetse pank 19..22 m, Lahepere, Keila-Joa), the Keila juga crest added by
  hand (`juga: 1`, places/keilajuga.md), then build-walls.py with the same box: packs E < 526 km only (no old pack lies there), the index
  merged. With a box build-walls reads only the ways of the box + 1 km (`roads`; the whole map took over 40 min): 2 min, 74 packs.

## A deck's floor is whole: src/deck-gaps.js (map health holes, 20 Dec 2026, morning)
- Pärnu mnt viaduct, seven holes and rows of dark teeth all along the tram bed. Two faults, both on every bridge: (1) the deck's raster is filled to the slab's measured edge (`w[ 13 ]`), the carriageway and the tram bed are drawn
  to their own widths; where these do not meet one saw the slab 0.9 m down (the car drove on nothing). The filler (`fillers`) closes only cells with no deck in the raster. (2) the fillers and the cells beside them were
  laid level, a square metre each: on a 4 % ramp every uphill edge came 2 cm through the tram bed.
- `DCOV` (in the pass that makes `c.upY`) notes the half metre cells of the deck something is drawn on, `deckGaps` gives the open ones between two drawn sides up to 5 m apart (not the parapet's strip), `onDeck` lays asphalt there with its
  corners on the deck's slope (`deckLevel`). Also the slit between a deck's end and the street that goes on (57,2141). Heights and what the car stands on did not change.
- `groundGaps` (streets.md) runs twice: what the first pass closed is a side for the second (52,2157; 5471,-357), and just past a walled strip a surface 0.35 m under its street counts as open (`rimLow`). Tram rails that lay in
  such a pit come up on the sheet: they were broken off for 20 m at the viaduct's south end.
- 50 of the 142 squares with car decks and 15 more with holes.py: 22 -> 14 places in the city, none new; lanes.py 12 squares, none new. Test: invariants.mjs 13, golden.json.
- Two more garage ramps the same morning: `center-1426` (under a house at its west end, only the open part is built) and `mustamae-4582` (a curved walls.js wall stood across its top, 27 m2 of pit); outline off the 2023 photo, floor off the 1 m
  bare ground; ground along three lines down the second: no step over 0.22 m per 0.5 m; not driven with physics. drop-walls.py also wanted w_538_6590 (pelguranna-3027, not run after that ramp was made): left as it is.
- A street's own cell in a cutting (`corr` 2, no ground drawn) with nothing drawn on it gets a sheet at the street's level (`ownfloor` in roads.js): 4211,-61. The older floor sheet is left out in every chunk that has a piece of rock cutting.
- holes.py did not see the fine ground beside walls (`c.wallMat`): six of its open places were that ground (-1010,3754 is a real grass strip), and four pokes at Laagna's car park (5480..5490,-393..-381) come up now that it does.
- The sunk yard beside Laagna tee's bridge (5500,-350; 36.2 m, the car park east of it 42.5 m): its east wall is `laagna-yard-east` in hand-walls.json. The jump at 5496,-360 went with the bank. NOT in: the wall's north end (5488,-384 .. 5503,-370) and the west
  one's (5484,-373 .. 5476,-389): within reach of the rock cutting the fine ground heaps up round them and the pokes grew (1.8 and 1 m2 -> 7.3 and 5.5). That corner (5480..5490,-393..-370) is the worst picture left on Laagna: walls.js walls and `CUT` walls have to share one foot there.
- patch-walls.py gives build-walls' road pass the tiles' own box now: 3 s instead of 10 minutes and more.

## Way-tunnels by place in the west: Pärnu mnt under the road at Topi (20 Dec 2026)
- lanes.py over the new area's big-road squares found a 6.6 m wall across both carriageways of Pärnu mnt at -13289,29210: OSM has them as
  tunnel=yes (1561031882 / 1561031884) under an unclassified road, the west's build drew them on the ground and the road over them on its
  bank. The only such crossing in the new area (two ground car ways crossing without a shared node, more than 1.5 m apart in height).
- The west's way ids change with every build (way-ids.js), so `src/way-tunnels.json` takes `at` (points) and `len` instead of `id`:
  roads.js `underAt` (right after wayIds) puts every ground car way piece no longer than `len` whose line passes within 2 m of a point into
  UNDER / UNDER_HOLD under its runtime id; wayTunnels does the rest. The scripts reading the file skip entries without `id`.
- Checked: the square again with lanes.py (2 places of 6.6 m -> 0), a picture from inside the tunnel. Heights are the map's own (no rows).

## The strip between a climbing street and its wall; Pirita's north bank (21 Dec 2026, night)
- Two checks of the nightly map regression failed behind the paint gate, both real. (1) approaches.py `ramp` (378.6,1071.9): the
  ground outside a map wall (`rw`, the outside band in buildSteps) lay at the segment's one foot level ( fy ), so beside a street
  on a slope the strip from kerb to wall was a row of treads, 0.44 m over the asphalt there; seen since the wheel stands on what is
  drawn. Now road-profile.js `footLevel`: the street's own level to 2.5 m from it, the foot's from 5 m, a street over 0.7 m off the
  foot is another level. Map walls only ( k < CUT0 ).
- (2) check-sites.py box 10_-7: the paving down to the Pirita path lay 2 m over the lidar at 5219,-3325. `bankHeight`'s taper is
  11 m wide at the north east end now (5 m by the bridge, where the abutment stands). Neither check's limit was changed.
- Checked: 14 boxes with the most walls, old against new: 10_-7 208 -> 187, -3_9 226 -> 196, 2_3 93 -> 80, -11_2 155 -> 150 m2,
  the other ten the same; lanes.py in 5 squares the same steps; both checks green; scripts/road-profile-test.mjs holds both.
- One headless browser at a time for these scans: two ran out of memory on an 8 GB box.

## Railway viaduct pier caps reach into the slab (map health flat, 22 Dec 2026)
- detector 4 (flat.py): the top of a pier row's cap (`mats.dark`) lay exactly in the deck's underside (`mats.concrete`), one plane
  in two greys; on a sloped deck the level cap crossed it (25 places, 280 m2: 1434,1946; 1484,-1359; -847,937; Rail Baltica 10487,-1239).
  structures.js reads the deck over the cap's whole length: the column stops at the lowest underside minus the cap, the cap runs
  to 8 cm over the highest underside, at most to 0.2 m under the deck's top. 8 squares: the pair 25 -> 0. invariants.mjs 40.

## Viaducts driven with the real car; nothing laid stands up a wall (Martin, night of 24 Dec 2026)
- Martin: "all viaducts and big junctions are still broken, on some one cannot drive at all". The older checks (drive-check.py, lanes.py) passed at
  Haabersti, Ülemiste and Pärnu mnt, so the measure was wrong, not the complaint. Three new tools in scripts/bridges (vite on :5173 or `URL=`):
  - `phys-drive.py "x,z,r" ...`: the game's own car is driven over every deck of the place and along every street under a deck or a railway viaduct, each
    lane, both ways on a two-way street, 140 m (80 m under) before and after. Finds: `stuck`, `fell` (1.5 m under the way), `off` (5 m off the lane),
    `air` (wheels up 0.35 s+ at 50 km/h), `bump` (the ground under a wheel 10 cm+ off the line of its last two frames; a number over 100 is a vertical hit in
    m/s2). Lane lines follow each piece's own width, lanes and tapers (road-profile.js `widthFn`): with one width for a whole route the car was sent over
    a slip lane's edge and the "faults" were the test's. A three-lane two-way deck has one lane a side. Decks under 4 m wide (foot ramps) are no seeds.
  - `upright.py`: m2 of laid surface and paint steeper than 31 degrees, by material and build step (the page runs with `__dbg`). `ALL=1` lists walls too.
  - `edge-check.py`: the outer wheel track of every carriageway against the way's own height (a cliff or a bank inside the lane), and `teeth`.
  - `probe-dbg.py` = walls/probe.py with `__dbg` on. The list of places: every car deck of the packs, joined within 350 m: 133 places, 11.2 km of deck.
  - Two headless browsers at once ran out of memory here (a page crashed); a vite dev page reloads when src/ is edited: one run at a time, no edits meanwhile.
- **Base line, all 133 places, 1 261 drives: 74 places clean, 23 stuck, 6 off, 80 in the air.** What that was:
  1. **Asphalt up the walls of every walled ramp** (seen, not felt): the map's own retaining walls (`rw`) are no `cut` for Builder.polygon, so base map areas
     (type 4 above all) reaching over both levels ran up the wall in shards, with lane lines as white poles (Haabersti -5405,1652: 1 559 steep faces in 44 m).
     Now `upright()` in Builder.polygon splits a triangle that stands steeper than 31 degrees over 0.35 m+ down to 0.7 m and drops what is still steep;
     layOnGrid (area-grid.js) leaves such half cells out; `Builder.dropUpright()` takes what is left out of every laid surface, `mark`, `wear` and `iron` before
     the mesh is made. Physics is untouched (the car stands on the rasters). Haabersti: 1 574 m2 of upright asphalt and paint -> 2.
  2. **A crash barrier across the road** (13811,-2347, nine drives ended on it): the rail of the road below climbed the abutment and stood across the lanes of
     the road over it. raceway.js `railLevels` cut only the low side of a 1.5 m jump ("falling off an embankment"); now the high side goes too (`bottom`).
  3. **Pirita, 250 x 210 m of park under water, the road a causeway** (5545,-3320, Martin's mark my00gyn0, 7 stuck / off and 12 flights): the map's river
     polygon holds the land inside the old loops (the islands' holes were lost joining the rings). roads.js buildWater: in a piece that fills a twelfth of the
     chunk, when half of it lies 0.8 m+ over its lowest 3 %, a cell 0.5 m+ over that low level stays land. Flat pieces are untouched. A rebuild should keep
     the inner rings (prepare-extra `joinRings` / `inPoly`) and this can go.
- Not the map's fault, learnt on the way: Pärnu mnt under its viaduct (-542,3747) and the Maardu bridge (13284,-5285) only failed while the test ignored
  tapers and odd lane counts. Haabersti's two viaducts are one lane each on a 6.3 m slab (ways 16146 / 16353, w 3.4): driven clean on the centre line.
- **Left, in the base line's order** (`.cache/phys-all.json` is not kept; run the place again): 15183,-7088 Muuga port, a torn seam between way 9358 and the port
  yard, steps to 0.58 m and a 1.3 s flight; -13103,31565 a 190 m/s2 hit and 1.2 s in the air (west); 1255,-177 the linkspan way 3424; -2307,3360 way 21951 (a 16 m
  service deck); Ülemiste 2695,1481 lane 4 of 13293 (a hit of 200 m/s2) and the pair of 0.19 m steps at 2614,1396; about 90 drives with such pairs of +-0.15..0.2 m
  two or three metres apart (a kerb or island lying in a wheel track: -1385,3633; 6291,-449; 8606,8621; -8850,2780 has +-0.37): one cause to look for, not 90 places.
- Checked: phys-drive before / after at the changed places (13649,-2236 9 stuck -> 0; 5492,-3462 7 + 12 -> 0; Haabersti, Ülemiste, Pärnu mnt, Pirita sild no
  worse), pictures before / after, npm test, the perf gate's two commands.
