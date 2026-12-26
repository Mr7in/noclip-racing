---
paths:
  - "src/harbour.js"
  - "src/vanasadam.js"
  - "src/silja.js"
  - "src/quay-level.js"
  - "scripts/harbour/**"
  - "public/harbour.json"
  - "src/vanasadam-ships.json"
  - "scripts/ships/vanasadam.py"
  - "scripts/models/build-ferries.mjs"
  - "scripts/models/build-cruise.mjs"
---

# Harbours, Vanasadam, Silja Europa

## Harbours: water at the quays, Vanasadam (6 Dec 2026)
- Martin: grass where the quays meet the water at Muuga (Maardu) and Vanasadam. The 5 m terrain model is older than the quays: it
  filled Muuga's whole basin as land (drawn as lawn) and missed newer quays. `python3 scripts/harbour/build-harbour.py <10 cm sheets>
  [debug folder]` (sheets from scripts/paint/fetch-ortho.sh, E 542..545 N 6589..6591 and E 552..557 N 6594..6598) reads the 2023
  orthophoto inside the zones (`ZONES`): water = dark and smooth (or a smooth grey with a green-blue cast, sunlit canals) joined to
  the sea the terrain knows; a quay = bright grey. Ferries at a berth read as quay: `FORCE_SHIP` footprints are water.
  Writes public/harbour.json: terrain nodes to overwrite (world.js `loadHarbour`, also the 50 m far terrain), a 1 m water raster per
  street chunk (roads.js `buildWater`; the ground is masked over it, the base map's surfaces are not laid over it, street cells
  there are not street), a paved plane (lawn on a quay becomes concrete, `harbourPave`), the quay edges (src/harbour.js: a 6 m
  concrete deck on the ground's height, the quay wall into the water, bollards; a sliver of land between berths gets nothing).
- Do not use the 1 m mosaics in R2 (ortho/2026-z12) for anything that must sit on true coordinates: here they were 25 to 35 m off.
- src/vanasadam.js: Admirali sild (white swing footbridge, mast over the pivot, drivable deck, solid parapets; the span is fitted
  quay to quay on the water raster and meets the map's own footbridge deck at its ends), "Sadama gymkhana" on the D-terminal yard
  (track id `sadam`, joins the gymkhana list like the airport's), the ferries Silja Europa (Tallink livery) at the D-terminal east
  berth and Isabella (Viking Line) at the A-terminal, four Scania Touring coaches on the coach lanes (instanced, solid boxes,
  drawn within 420 m). Models: `node scripts/models/build-harbour.mjs` from Martin's Downloads (tr-silja_europa.glb,
  tr-isabella.glb, tr-scania_touring.glb in scripts/models/raw): bow +x, keel at -draft, the Silja's spec-gloss material turned
  metal-rough (three.js no longer reads spec-gloss). The coach is a light stand-in (Martin: placeholders): its inside dropped,
  everything baked into one mesh with the colours in the vertices and thinned with the sloppy simplifier to ~6 000 triangles
  (20 kB; it was 147 000 triangles and 2.7 MB), drawn flat-shaded.
- Terminals drawn (malls pipeline, `SITES` in build-malls.py): D-terminal with its car park, A-terminal (its main block is not in
  OSM: `poly`, traced off the lidar), Kruiisiterminal. `ONLY=d-terminal,a-terminal,kruiisiterminal`, lidar sheets 589542..590544.

## Harbours, second pass: flat quays, straight edges, Silja's car deck, yard paint (6 Dec 2026, afternoon)
- Martin: quays are flat asphalt, edges straight lines, Admirali sild drivable end to end, Silja Europa at the linkspan with the
  stern door open and a car deck to drive into, harbour paint as straight lines.
- build-harbour.py: the land is vectorised, every corner standing under 2.2 m off its neighbours' line is dropped (Visvalingam
  by height), and the water raster is drawn again from those polygons (land 0.6 m inside the line). `FLAT` (per zone, polygon
  in E-542000 / N-6589000) and Muuga's 300 m band: land nodes laid on a robust smooth surface (median 45 m + blur), blended only
  towards inland land; the third raster plane is this flat zone. world.js: ground classes there become asphalt (6),
  `visGround` does not drop quay vertices at the water in a harbour zone, `harbourFlat( x, z )`. roads.js: streets in the flat
  zone lie on the quay (V raster = smooth terrain, DSM ys of type-0 ways dropped). harbour.js: a 1.8 m concrete cap, no 6 m deck.
- roads.js `DROP_DECKS` (tests on a deck's points), `DROP_WAYS` (ways and their piers), `FLAT_WAYS`. Admirali sild drops the
  map's 2.66 m slab and runs quay to quay (ends where the terrain is up at the quay's level). silja.js drops the D-terminal's
  upper vehicle ramp (ways 16487, 16501; it ended in the air) and flattens 16498 / 37506 under it.
- src/silja.js: Silja Europa at the west berth (stern middle 1697,-837, heading 71, model hull 31.8 m wide: no squeeze;
  Isabella neither). The model's own hull is discarded in its shader inside the car deck box and the door (ship frame,
  `clip()`); our box: floor 2.6, 5 m high, 21 m wide, transom x -95.4 to x 40, frames, beams, strip lights, folded deck-4
  panels, yellow lanes. Stern ramp 11.5 m + linkspan with a lifting portal to the quay; `floorY` in the ground hook, walls solid.
- scripts/harbour/paint-harbour.py <10 cm sheets> [debug.jpg]: white paint of Vanasadam's flat quays as straight bars
  (top-hat, thin full rectangles, same asphalt tone on both sides), collinear bars fitted as one line; written into the paint
  packs with flag bit 8 (a rerun replaces them), not within 1.2 m of a planned line. Run after build-harbour and after plan-paint.
- Third pass (6 Dec evening): paint-harbour.py also fits curved marks as exact circular arcs or straight pieces (skeleton path,
  every point within 10 cm, split where it is furthest off), and every mark needs asphalt of one grey tone on both sides every
  10 m (`on_asphalt`: kerbs round islands and marks in the grass are dropped). The Sadama gymkhana is painted yellow (the yard's
  own queue lanes are white). On the flat quays there are no raised pavements (`sw`, `swa`), paving and setts ground classes
  become asphalt too, and OSM fences anywhere in a harbour zone are drawn as a 2.2 m galvanised mesh fence (prop 32), not pickets.
- The Sadama gymkhana goes on board (6 Dec night, id `sadam-laev`, 1.29 km; the old yard-only `sadam` times stay under their
  own id): yard slalom and circle, round the south tip of the berths' basin (it reaches z -785), up the linkspan on the east
  lane, through the stern door, a slalom on the car deck (in-lane frame z +6, pylons at 30 / 45 / 60 / 75 m), a U-turn round a
  pylon at frame x STERN + 110, out on the west lane and back over the yard. The lap is planned in world coordinates
  (`points()`, ship frame through silja.js `shipW`), its heights on board from `shipLineY`; no edge lines or edge cones on
  board (the walls are the course). The deck's lifting posts stand 1.2 m off the walls. The cone list keeps its own box
  (`coneBox`) for treesNear. The flat zone reaches z -715 there now.
- The D-terminal's dropped upper ramp left its deck slabs, piers and an elevated junction disc and caps hanging in the air
  (a black disc over the yard): roads.js `DROP_PIERS` tests ( x, z ) and drops pier rows there and junction discs / caps / hulls
  higher than 5 m; silja.js drops the decks along the ramp's line. Found by hiding scene groups one by one in view.py `PRE`.
- drive-view.py takes `LAP=<json of x, z, y>` for a lap built in the game (dump it from `__game.game.data.tracks`).

## Streets sunk beside the flat quays (Kaardipatrull, 14 Dec 2026, night)
- Mark mxm0xrcf (D-terminal yard, 1689,-691): the queue lanes just south of the flat zone (ways 16494..16500, 18583,
  37507..37609) kept map heights of 0.0..0.5 m while the yard is 1.8..2.0 m (1 m lidar and the terrain agree): a 1.7 m pit with
  a 2 m step at the flat zone's edge. roads.js: in a harbour zone and within 50 m of the flat zone (`nearFlat`; Linnahall's paths
  keep theirs), a ground way whose heights lie 0.6 m+ under smoothAt at half its points or more lies on the ground (ys 0), and
  junction discs, caps, hulls and the neighbours' ghost pieces (`d.g`, which seed the ground raster too) sunk that much go onto
  the ground. Checked: ground 2 m grid over x 1600..1820, z -800..-640 (only the basin tip's water left), pictures from the mark
  camera before / after, npm test.

## Muuga's flat zone was a 300 m band round its box (18 Dec 2026)
- Map health finds 13115,-5424 and 12950,-5559: woods, villages and fields round Muuga drawn as one grey asphalt plain, and both
  railway viaducts (ways 4373, 4812) ended in a 4..7 m cliff because their ramps (4371, 4811) were pressed onto the "quay".
  Cause: build-harbour.py measured "within 300 m of the water" while a 1 m line of false water still ran round the zone's box;
  clean-water.py took the line away on 9 Dec, the flat zone it had made stayed. `scripts/harbour/clean-flat.py` takes the published
  harbour.json back to the real port (4.1 -> 1.8 km2: within 300 m of real water and on paved / concrete class land; dunes and the
  beach east of the port stay sand), returns the levelled terrain nodes to the terrain model (25 m blend); build-harbour.py is fixed too.
- roads.js `inPort`: the port's rules for fences (prop 32) and dropped map walls (`rw`) hold at Muuga only within 50 m of the flat quays.

## A street onto a linkspan climbs from the quay (map health steps, 18 Dec 2026, evening)
- Streets on the flat quays lost their map heights, the linkspans kept theirs: a 0.6..1.2 m step across the lane at the ramp's hinge (12949,-6042; 1900,-968; 1262,-913; 1740,-777). roads.js now lets such a street
  climb to the hinge over its last 15 m (only where a deck starts there, up to 1.5 m). steps.py 3 squares: those gone, none new; boxes 3_-2, 25_-13 unchanged.

## The quays are level to their edge and across chunk seams: src/quay-level.js, scripts/harbour/quay-lidar.py (map health lanes, 20 Dec 2026, night)
- lanes.py's first rolls of Vanasadam found 8 places round 1125,-1125 and 38 round 1875,-1125 (the D-terminal's queue lanes). Two causes:
  - A street on the flat quays loses the map's heights, but the neighbours' pieces that reach into a chunk (ghosts, `d.g`) kept them, and they shape the ground past the seam (rim-seeds.js) and the surfaces over lanes (lane-cap.js): the quay
    stood 0.35..0.6 m apart on the two sides of every seam a street crosses. `quayLevel` lays ghost ends inside the flat zone on the quay too.
  - build-harbour.py took the quays' level from a median of the old terrain model: 2.5 m in the middle, 1.5..1.9 m at the water, the cruise pier a metre low. `python3 scripts/harbour/quay-lidar.py <folder of NNNEEE_dsm.tif> write`
    sets every node of Vanasadam's flat zone (and the pier, which is past its polygon) to the 1 m DSM's level ground, cranes and ships out, and gives water nodes that touch a quay its height in the smoothed field. **Run it after build-harbour.py / clean-flat.py.**
- A street that climbs to a linkspan (last 15 m, `d.climb`) takes the quay up with it: the real ramps are paved fans (1251,-967; 1265,-912). Before it hung up to a metre over the quay.
- Those level steps use `smoothAt`, not `height`: a neighbour chunk already built had its streets' offset in `height`.
- Muuga's nodes are as they were (its four port squares have no jump). Kept: the gymkhana's jump ramp at 1829,-755 is a verdict, 1900,-969 and 1687,-820 are 0.15 m at a hinge.
- lanes.py: a 750 m square whose corner chunks lie past the streaming radius said "road tiles not ready" and was never measured (1875,-1125); it now goes to its quarters like a square with missing samples.

## One zone at a time: Kopli and Paldiski (22 Dec 2026)
- Martin: build out the tip of the Kopli peninsula (places/kopli.md), cargo ships in Paldiski too. Three new zones in build-harbour.py: `kopli`
  (BLRT's two basins, the west mole, the long outer pier, the Bekker basin; sheets E 536..537, N 6590..6592), `paldiski-s` (Lõunasadam; 576505, 577504,
  577505). A third, `paldiski-n` (Põhjasadam; 579502), was built and taken out again (commented out in the script): flattening it put steps of
  1.52 and 1.17 m into the pier's ways (lane health 2 -> 6 places). Põhjasadam keeps its old ground; its two ships are placed by hand (`FIXED`
  in scripts/ships/berths.py).
- West of x = 0 (Kopli, Paldiski) roads.js treats a zone differently from Vanasadam and Muuga: the whole-zone `inPort` rule and the sunk-street rule
  hold only for x > 0, and a way that leaves a flat zone keeps its own heights beyond it, blended over 20 m (Kopli's way 20774 stepped 0.56 m).
- **`ONLY=kopli python3 scripts/harbour/build-harbour.py <sheets> [debug folder]`** builds just the named zones and lays them into the published
  harbour.json (chunks and terrain tiles by key, edges inside the zone's box replaced). Never run the script without ONLY again: Vanasadam's and Muuga's
  data in the file was worked over by clean-water.py, clean-flat.py and quay-lidar.py afterwards. `DRY=1` writes nothing (look at the debug picture).
  Before a second run of a zone put the file back as it was (git checkout): a key the first run wrote and the second does not would stay.
- New knobs: `FORCE_LAND` (a pier too narrow for the photo or hidden under ships: Kopli's outer pier, 9 m wide; Põhjasadam's long pier), `KEEP`
  (boxes where the photo is not asked: tank shadows on Kopli's north-east shore read as water). Kopli's `FORCE_SHIP` list is the 2023 photo's ships
  and both floating docks.
- Two faults of the script that only show where a zone's box runs through open sea (Vanasadam's and Muuga's boxes end on land): the opening ate the
  raster's own rim, a line of lawn 2 m wide along Kopli's west border (with ONLY the rim cells are sea where the terrain has sea), and the erosion
  that decides which 5 m nodes are water treated the rim as shore, raising a row of nodes there (`border_value = 1`).
- Kopli's south basin was land in the terrain (290 000 m2 to water; map health's "harbour basins are grass", 20 Dec). Not done for the new zones:
  quay-lidar.py (the quays' level is the old terrain's median, not the 1 m lidar), paint-harbour.py.
- `python3 scripts/harbour/water-map.py x0 z0 x1 z1 out.png [m per px]`: the raster as a picture with the quay edges and a grid.
- The 2023 flight strip ends in the bay south-west of both Paldiski ports: beyond it the sea is the terrain's.


## The water's edge crawled: two sheets of sea, and the car's surroundings mirrored in it (Martin at Kakumäe, 24 Dec 2026)
- Martin: "the quay and the waterline at Kakumäe flicker badly, look every such quay over." Two causes, both on every shore of the map, none in the quays:
  - **The sea was drawn twice.** roads.js `buildWater` laid a sheet of its own (the chunk's 1 m raster: terrain under -0.2 m, a harbour's wet cells) at 0.0 m over
    the big sheet at -0.14 m. Its mask ends where the bed is 0.2 m down, so it stopped a few metres short of every bank with a soft edge: two waterlines, and
    from about 300 m the two sheets fought for depth. Now a raster level at `SEA_LEVEL` is not drawn: the ground is cut away over those cells anyway and the big
    sheet shows under it, in the harbour zones too. The raster itself stays (`c.water`, `waterLevel`: a car sinks as before). Rivers and lakes keep their sheets.
  - **The water mirrored the car's reflection map** (carEnv, 12 Dec): the ring of houses and trees round the car, with no parallax. A hall beside the quay lay
    over the bay as a grey slab with upright edges, and the slabs jumped as the cube was redrawn side by side. main.js `waterEnv`: the sky alone (the sky
    dome with `HZ_NONE` over a plane in the haze's colour), made once with three's PMREM at load. `roads.env` is that map.
- scripts/marinas-test.mjs fails if either comes back.
- **How it was found**: a picture pair with nothing changed but `camera.near` (0.3 and 0.32): only pixels where two surfaces fight for depth differ, texture
  detail does not. A camera moved 3 mm lights up every paving joint instead. Then scene groups hidden one by one (the sea sheet, the rasters, the env map).
  A near-plane pair also flags whatever the near plane cuts (a light pillar's ring, the car's roof): look at the difference picture, not at the number.
- Still as it was: outside the harbour zones a quay is a bank of the 5 m terrain sloping into the water, lawn green where the ground class says so
  (Kakumäe's moles, Pirita). Vertical quay walls there want zones in build-harbour.py without a flat zone (the script levels everything within 300 m of
  the water when a zone has no `FLAT` polygon: give it a switch first).

## Kopli's south end and Meeruse harbour are in the game (Martin, 25 Dec 2026)
- Martin, with a picture of the big map: take the left-out bits in, the harbour quays and the little piece of land. The border ran through both Kopli piers' heads and cut Meeruse harbour off
  (x -4100..-3700, z -1660..-1430). scripts/area.json: three corners moved out to sea (before it: area-2026-12-23.json). No map build: streets, houses and ground were there already (KEEP, 600 m past the border).
  Only one unnamed service way came in, so the nav graph is as it was.
- build-harbour.py: zone `kopli` runs to N 6590250, new zone `meeruse`. **Always build them together: `ONLY=kopli,meeruse`** (sheets E 536..538, N 6590..6592); they share street chunks (merged now) and a terrain tile.
  A run of the unchanged script gave today's file byte for byte, so the rest of harbour.json is untouched.
- New in the script: `HAND_WATER` / `HAND_LAND` (quay corners read by eye off the 10 cm photo: Bekker's berth, Meeruse; a ship alongside had read as holes and islands), `LEVEL_RIM` (a water node touching the
  quay takes its height, as quay-lidar.py does: without it the edge sloped to 0.3..1.2 m and showed teeth), long straights cut 4 m from their corners.
- src/harbour.js: a piece of edge ending at a corner took its normal from one side only and lost its wall (a 100 m quay without one); the neighbours come from the whole edge now, in every harbour.
- public/walls: Bekker's quay edge (537750_6590750, 537750_6591000) taken out: the lidar wall stood 6 m inside the real edge. A new build-walls.py run would bring it back.
- Checked: steps.py two squares 0 places; lanes.py -4125,-1875 0 (-3375,-1125 is 'incomplete' with and without this change); the car stands on both quays and on four pier heads, one keyboard drive down Meeruse's
  breakwater. Not checked: a real GPU, a phone, frame cost. Not there: ships in Meeruse, the gravel heaps. A click on the big map still lands on the nearest named street, not on the quay.

## Tallink's ships and a cruise ship at Vanasadam (Martin, 26 Dec 2026)
- Martin: two or three Tallink ships more, exactly as they are, "more of an Estonian thing", and a giant cruise ship at the cruise terminal; look on Sketchfab.
- **No Tallink ship is on Sketchfab** (CGTrader sells a SketchUp Megastar for 59 $). `node scripts/models/build-ferries.mjs [id]` draws Megastar, MyStar and Baltic Queen from nothing, measured off
  side-on Wikimedia Commons photographs (named in its head; looked at only). About 2 000 triangles, one mesh, one 2048 x 512 picture and 70 kB each. The side is laid on by x and y, so raked fronts
  carry the window bands too; names are plates of their own, readable from both sides. Plain type; **the emblem on the funnels and the script lettering are not drawn.**
- **Guesses**: the green top decks (off the 2023 orthophoto for the shuttles, assumed for Baltic Queen), the sterns' ramps, everything on the roofs, the plan of the bridge wings.
- The cruise ship: farhad.Guli's "Cruise Ship" (CC BY, CREDITS.md), `build-cruise.mjs`: 330 m, 11 000 triangles within 900 m, 2 100 beyond. No real ship, no name on her.
- Berths: `python3 scripts/ships/vanasadam.py [check.png]` -> src/vanasadam-ships.json: pushed off the quay until the hull is clear of the raster's land, no two hulls nearer than 8 m. Megastar bow in at the
  D-terminal's east berth as on the 2023 photo; Baltic Queen and MyStar on the long north quay (really they use the D-terminal too, it has two berths); the cruise ship on the outer cruise pier's west side.
- Solid (`hullSolid` in vanasadam.js). Cost, headless, ships hidden against shown: +2 calls, +0.8 % triangles at two places on tier 0. Not checked: a real GPU, a phone, ramps or gangways to the ships (none).

## The cruise piers in asphalt, the strip of lawn in the sea (26 Dec 2026, night)
- Martin's drone picture: lawn on both cruise piers, and a green step in the water before the cruise ship's bow.
- **The strip** was the zone's own north rim: `build-harbour.py` once took a zone's border for a shore and raised the row of 5 m nodes on it to 1.5..2 m
  (`border_value` mends that for new zones; Vanasadam and Muuga are never built again). `scripts/harbour/clean-rim.py write` makes such nodes sea: about
  460 at Vanasadam (z -1720, x 150), about 980 at Muuga (z -8300, x 10950). Without `write` it only lists them; it must list none.
- **The piers** lay past the flat zone's polygon, so `harbourPave` left them lawn. `scripts/harbour/cruise-piers.py` draws both anew from corners read off the
  2023 orthophoto: straight edges, level at 2.6 m, flat plane set (asphalt); the mole's outer end is asphalt too. A second run changes nothing.
  Then `python3 scripts/ships/vanasadam.py`: the cruise ship lies against the outer pier's new edge.
- A chunk's ground is lawn until its class map is decoded (some 15 frames after the chunk is built). On the software renderer that is over 10 s: a green quay
  in a `view.py` picture may be that. Look at the place a second time before looking for a fault.
