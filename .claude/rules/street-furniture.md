---
paths:
  - "scripts/street/**"
  - "scripts/limits/**"
  - "src/speed-limits.js"
  - "src/guardrail.js"
  - "src/shopsigns.js"
  - "src/signs.js"
  - "src/citygates.js"
  - "src/signs-data.json"
  - "src/props.js"
  - "scripts/rail-test.mjs"
  - "scripts/prop-check.mjs"
  - "src/fences.js"
  - "public/furniture.json"
---

# Street furniture, signs, barriers, flags on lamps

## Fuel brands, city limit signs, ground tones (Dec 2026)
- Fuel station looks: see "Every station to the Kristiine standard" below (src/fuel-kit.js `STYLES`; the old `BRANDS` table in fuel.js is gone).
- `python3 scripts/street/build-signs.py $CITY_CACHE` (needs Tallinn.osm.gz and public/city) -> src/signs-data.json, drawn by
  src/signs.js: where OSM's trunk / primary / secondary ways cross the Tallinn boundary relation, inbound traffic gets the white
  TALLINN sign, outbound the same struck through, and on roads 1, 2, 4, 8, 15 a blue distance board 150 m on (road kilometres
  from the centre in `DEST` less the straight line from the centre x 1.12). 31 signs, on the right-hand verge, not solid.
- The asphalt tile (roads.js `textures`) has no dark patches any more: on a 4 m tile they repeated as rows of spots across car
  parks. Lawn (ground class 0) is a calmer green.
- Background jobs in a cloud session: start long runs with the Bash tool's run_in_background, not `nohup ... &` (those were
  killed while the session waited on a slow tool call).

## Forest stage, road barriers, trees, engine synth (6 Dec 2026, night)
<!-- This section was split by topic. Its other bullets are in .claude/rules/circuits.md, .claude/rules/look.md, .claude/rules/audio.md. -->
- Road barriers outside town (Martin: on the highways out of town, not in the city): `python3 scripts/street/build-rails.py` ->
  public/roadrails.json (fetched by raceway.js, planned as a site `maanteed` with only `rails`). Kind-1 car ways 7 m wide or more,
  not bridges, outside the convex hull of the town-limit signs (src/signs-data.json) + 120 m and inside the play area; both verges
  1.3 m beyond the asphalt, broken wherever another carriageway comes within reach (junctions, slip roads). About 178 km.
- Shop signs (6 Dec 2026, night): `python3 scripts/street/build-shopsigns.py <folder with Tallinn.osm.gz>` -> public/shopsigns.json
  (about 4 900 named shops, cafes, restaurants, pharmacies, banks inside the play area: [ street x, z, unit dir to the shop, reach,
  name, style ]). src/shopsigns.js casts a ray from the street point at the building 3.2 m (then 2.4 m) up and hangs a 0.75 m board
  on the wall it hits, 0.55 m out (in front of the photo facades), square to the wall; one canvas atlas + one mesh per 200 m cell,
  built within 260 m of the car (one cell per 0.4 s, retried while the buildings stream in), dropped beyond 420 m. `STYLES`: chain
  colours (Rimi, Selver, Coop, Maxima, Prisma, Lidl, pharmacies, banks, fast food...) or a colour per kind; plain lettering only.
- Traffic signs from OSM (6 Dec 2026, night): `python3 scripts/street/build-roadsigns.py <folder with Tallinn.osm.gz>` ->
  public/roadsigns.json, a raceway.js site `liiklusmargid` with `tsign` [ x, z, yaw, type ] (0 give way, 1 STOP, 2 give way + blue
  roundabout disc at every roundabout entry 7 m before the ring). OSM give_way / stop nodes: the approach is towards the nearer end
  of the way (or `direction`); the sign stands on the right-hand verge of the game's carriageway (snapped, half width + 1 m), facing
  the cars that come. 1 422 signs. Knock-down posts like the circuits' boards.

## Street furniture, zebras, flags, crash barriers that give (7 Dec 2026)
- Zebras only where Tallinn paints them (Martin: every yard exit in Lilleküla had two white bars across the pavement). Those were
  plan-paint's "map crossings" (OSM highway=crossing nodes where the photo showed no zebra): every footway meeting a driveway.
  `python3 scripts/street/osm-load.py Tallinn.osm.gz osm.pkl` (nodes in game metres, tagged nodes, tagged ways; 2 min), then
  `python3 scripts/street/fix-crossings.py osm.pkl` takes those stripes out of public/paint unless OSM says painted (zebra / marked /
  uncontrolled / traffic_signals, crossing_ref=zebra, crossing:markings) and the road is a street (not service, track, living street).
  Run it after every plan-paint.py. prepare-extra applies the same rule to `x` (and the blue crossing signs) for the next map build.
- `python3 scripts/street/build-streetkit.py osm.pkl` (needs public/city) -> public/streetkit.json, a raceway.js site `tanavad`
  (raceway.js `furniture`): `bol` OSM bollards (steel, concrete blocks, planters; ways of them every 1.5 m), `lgate` parking barriers
  (arm across the way, post on the right), `isl` keep-right posts (sign 413 + yellow / black reflector) on the noses of the base
  map's traffic islands (Tallinn only; a "nose" with another island piece within 1 m in front of it is a cut, not a nose), `rails`
  OSM barrier=guard_rail in town (not near the highway rails), `lflag` flags on street lamps. Everything is a knock-down item;
  `tr.loss` (vehicle.js) sets the speed a car loses knocking one down (blocks 10 %, planters 8 %, else 3 %). Nothing is left on
  a bridge deck or under one (`decked`): it is not clear which level it stands on.
- Flags on lamps (flags.js `buildLampFlags`), as Tallinn hangs them (Martin's picture, 10 Dec 2026): a grey clamp at 4.2 m, two
  short sockets along the street, a wooden staff in each at 45 degrees, a 0.95 x 0.6 m flag on each with its hoist along the
  staff (top stripe at the tip) and the cloth hanging by its own weight (flags.md). One holder a lamp (`flagLamps`: Pirita bridge lists its lamps twice). Estonian flags on every lamp along Nõmme tee (Martin) and
  Mustamäe's main streets (Ehitajate, Mustamäe, Akadeemia tee, Sõpruse pst, E. Vilde tee: the district keeps flags on its street
  posts), Tallinn flags on both sides of Pirita bridge's median lamps (Martin). A flag waits for its lamp (roads.js prop type 1) to
  be built (`lampFlagsTry`) and goes down with it. Add streets in FLAG_STREETS.
- Lamps over water stand on the bridge deck (roads.js buildProps; Pirita bridge's lamps stood in the river), and raceway.js
  `ground()` does the same for its things (Kloostrimetsa's tape posts were in the river under the bridge).
- Crash barriers that give (src/guardrail.js `Rails`; Martin: the rails were rock hard and the car got stuck on them): all `rails`
  (highway rails, OSM guard rails, the forest stage) are a W-beam on 0.5 m stations with posts every 2 m, height smoothed over ~8 m.
  The car meets the beam as a line (`world.railHit`, called in vehicle.collide after the parapets), not as posts. A hit faster than
  1.5 m/s across the rail dents a bell of stations (about 3 cm per m/s, at most 0.75 m, sigma 1.1 m), the vertices follow
  (`flush()` once a frame) and the car loses speed in proportion to the new dent. `node scripts/rail-test.mjs` (in npm test):
  square hits dent and stop without bouncing back, a 6 degree brush at 144 km/h keeps ~90 % of its speed.

## Fence panels never stand on a way (Kaardipatrull, 15 Dec 2026)
- Mark mxme4cu7 (Katariina käik, "tee korda ja sõidetavaks"): the cadastre's yard fences (prepare-extra, types 12 board fence
  and 10 hedge, drawn round every small residential plot) ran across the old town's alley under the Vene 12 arch; the build only
  kept them off car roads (`nearestRoad`), and the client only off painted lanes (`laneDepth`).
- roads.js `panelOnWay`: a panel of any fence / hedge / wall kind whose whole length comes within the drawn half width - 0.1 m
  of a way of kind 1..6 (footways, paths, tracks, cycleways, streets; pieces and ghosts, not decks or tunnels) is left out:
  where a mapped way passes a fence line there is a gate. Offline count on map 2026-12-05a: about 16 000 of 1.9 M panels.

## Shop boards do not lie over each other (16 Dec 2026)
- Martin: a long shop name ran over the next shop's board. shopsigns.js `build`: two boards share a wall when they face
  the same way within a metre of one plane at one height. Where they do not fit side by side with a 20 cm gap both are
  shortened by their share (the name is squeezed, never under 1.5 m); where even that does not fit (shops behind one
  door) the later one hangs a row higher.
- Counted as cells are built (`__game.shopSigns.stats`): in four of the densest areas (Kesklinn, Ülemiste; 452 boards)
  131 pairs overlapped, 0 after the rule (35 shortened, 105 raised). Not looked at on a wall yet: a centre with many
  shops at one point becomes a stack of boards. Boards of two different 200 m cells on one wall are not compared.

## Crash barriers that fell off the bridge (Kaardipatrull mxrqnw5f, 17 Dec 2026)
- Mark mxrqnw5f (Martin, Väo interchange at 9549,-817, under the Tallinna ringtee bridges, "viadukt, tee", sev 3): OSM guard rails
  along the highway (streetkit `rails`) run on over the bridges; laid with raceway `ground()` they dropped off the embankment,
  down the abutment slopes under the deck to the street below, and one (the median rail) lay across the street in the gap
  between the two decks.
- raceway.js `railLevels` (only plans `tanavad` and `maanteed`; `self.__noRailCut = 1` in the page skips it for comparisons):
  stations every 1 m; a station goes when it is 1 m+ inside a lane of a ground street (`laneDepth`), 1.5 m+ under the run's
  highest station within 10 m, or 2 m+ under it within 40 m with a deck over it or within 5 m. Runs are cut there, scraps
  under 3 m go. Rails along the street under a bridge keep their level and stay.
- Checked: the mark's camera before / after (the rails climbing the slopes gone, the ones along the street under stay), the
  Iru interchange 13790,-2320 before / after (only the rails diving under the deck went), rail metres cut within 120 m: Väo
  ~100 m, Iru 85 of 3 627, three other interchanges 0..6 m; npm test.

## Traffic lights OSM maps where there are none (Kaardipatrull, 17 Dec 2026)
- Junctions built from photos have their own lights and boards: signals.md.
- Mark mxrrq5j7 (Martin, Harku, Rannamõisa tee roundabout south arm at -10093,599: "no traffic lights here, too many signs"):
  OSM tags the splitter islands' crossings `crossing=traffic_signals`, so prepare-extra put seven signal poles (prop 2, each with
  a blue crossing sign on top) round the ring. The 2023 photo and Martin: none.
- roads.js `NO_SIGNALS` (boxes x0, z0, x1, z1): signal poles (and their mast arms) inside a box are left out in buildProps.
  The yield signs (prop 7, roadsigns.json) stay; the paint pack is untouched. A map-wide rule needs the OSM extract (not in the
  cloud container): roundabouts with signal nodes on their arms are the candidates.
- Checked: the mark's camera before / after (lights and blue signs gone, yield sign stays), a view over the ring, npm test.

## Place signs out of Tallinn: towns, alevikud, villages (19 Dec 2026, evening)
- Martin: add the town limit signs, settlements and villages. `python3 scripts/street/build-place-signs.py <folder with asustusyksus.shp>`
  (Maa- ja Ruumiamet, https://geoportaal.maaamet.ee/docs/haldus_asustus/asustusyksus_shp.zip, cp1257; needs public/city) ->
  src/place-signs-data.json, drawn by src/signs.js with the Tallinn signs. Where a game car road (kind 1, or kind 2 4.5 m+) crosses
  the line between two settlements: into a linn / alev / alevik (TYYP 4, 5, 7) the white 571 "Asula" sign with the name, leaving one
  572 struck through; into a village (8) a blue name board, only on roads with a painted centre line. One per name and direction in
  250 m, right-hand verge, not on another carriageway. Tallinn and its districts keep build-signs.py's signs; types 3..5 are kept
  out of src/signs-data.json on purpose (its t 0 / 1 hull is the town of roads.js and build-rails.py). 750 signs, 129 places.
- Not like the real ones yet: the real 571 stands at the first houses, often well inside the line; the village board's colour
  (blue, white letters) is a guess, check it against a photo. OSM has 41 `traffic_sign=city_limit` nodes in the west: not used.

## Place signs at the first houses (19 Dec 2026, night)
- Martin: put the asula signs in the right place. build-place-signs.py now takes `<lod2 folder> <west.osm>` too: from the settlement
  line the road is followed into the town (the game's road pieces chained end to end, ends within 2 m join, the straightest piece
  on) until the LOD2 buildings (every 2nd vertex) put 10 points within 40 m; the 571 / 572 pair stands 25 m before that. An OSM
  traffic_sign=city_limit / EE:571 / EE:572 node within 12 m of the way in wins (19 in the area, 2 used). LOD2 zips of every vald
  of the area in <cache>/lod2 (Viimsi, Maardu, Rae, Jõelähtme, Kiili fetched as prepare-city does). Of 488 pair places: 72 at
  the houses, 92 with houses right at the line, 211 with no houses within 1.5 km on that road (Maardu's quarry land, roads
  through fields), 56 where the road could not be followed; those stay on the line. The village boards stay blue (Martin).

## Place signs are blue, and stand on the bridge (23 Dec 2026)
- Martin: "asulamärgid on Eestis sinisega, mitte punasega". Every place name is one white-on-blue board (`placeFace` in signs.js); the boards struck through in red (t 1 and 4) are left out of the list, not out of the data.
- Martin, the same evening: a settlement's name on a sign is always in capitals. signs.js upper-cases it as it draws, town and village boards and the distance boards alike (the data keeps the plain names); the board is 0.235 m a letter wide.
- `lift`: a sign whose road runs over a deck stands at the deck's edge (it used to stand on the ground under it: Keila, Keila-Joa, 14 of 561). It asks for the deck to go on 12 m each way along the sign's
  direction, so a sign under a bridge that only crosses its road (Lagedi, Soodevahe) stays. It also corrects a sign put up on the coarse far ground (TALLINN on Narva mnt stood 3 m under it).

## Rannamäe tee's bollards (23 Dec 2026)
- Martin: "need postid ... võrdsete vahedega ja jookseksid ühel joonel". OSM's row lay in the drawn lane and `outOfLanes` pushed its posts out one by one. `scripts/street/rannamae.py` (run after build-streetkit.py) lays
  the row anew, 2.45 m from the lane's smoothed middle, one every 2 m; a fourth value 1 in `bol` means placed by hand: `outOfLanes` leaves it. The walkers' half behind them: src/ground-paint.js.

## The city gates: black LED upside-down L's (23 Dec 2026): src/citygates.js
- Martin's Street View shot of Tartu mnt: a pair of black L's at the road into Tallinn. Right of the traffic coming in "Tallinn" and the real time (Europe/Tallinn, his ask; the world stays at noon), right of the
  traffic going out "HEAD TEED!"; the backs are blank. The city's logo on the real screen is left out on purpose.
- Found in Google Street View, three pairs: Tartu mnt (Circle K before Raudkivi tee), Pärnu mnt (Pääsküla), Rannamõisa tee (Tiskre). Google's "Tallinna tähis" on Viljandi mnt is a low letter sign, on Paldiski mnt no gate shows;
  none seen at the limit on Peterburi tee, Vana-Narva mnt, Randvere tee. A new pair is one row in `PAIRS`.
- Size from two cameras on Tartu mnt (60 m apart): about 10 m high, arm 6.9 m, band 2.2 m, 1.2 m thick. Along the road at the measured place (Google's own pins agree within a few metres), across it the post's middle stands
  5.5 m outside the game's kerb, so the arm ends over the kerb. One body mesh and one word a gate, one clock texture for all, redrawn once a minute and only near one.

## One number, one kind (25 Dec 2026)
- The "pass this side" discs of 24 Dec took prop 32, the port's mesh fence: every metre of fence on Reidi tee and in the harbours (710 panels round 2300,-640) was a blue sign. They are
  34 and 35 now; `node scripts/prop-ids-test.mjs` (in npm test) fails when a number of src/props.js is used twice. Next free: 36.

## No entry and one-way signs (26 Dec 2026): scripts/street/fetch-bans.py, build-bans.py, ban-check.mjs
- Martin: add the signs that forbid the way and those of one-way streets; driving past one puts the insurance up.
- Rows of type 3 no entry, 4 no vehicles, 5 "Ühesuunaline tee" in public/roadsigns.json; public/roadbans.json `bans` = the line behind each such sign (src/road-rules.js). Order, also after build-roadsigns.py (it drops them):
  ```
  Q='[out:json][timeout:600][maxsize:1000000000];(way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street|service|road|pedestrian)$"](59.12,23.95,59.60,25.12);)->.w;(.w;.w>;);out body;node["traffic_sign"](59.12,23.95,59.60,25.12);out body;'
  curl -s --data-urlencode "data=$Q" https://overpass.openstreetmap.fr/api/interpreter -o .cache/osm/roads.json
  python3 scripts/street/fetch-bans.py && python3 scripts/street/build-bans.py && node scripts/street/ban-check.mjs fix
  ```
  fetch-bans takes about 40 minutes, stops and goes on where it was; the city's job id is a row of D1 `mly_jobs` (signals.md), in `.cache/sig/city.key`. Mapillary ignores `object_values`: everything comes.
- A sign needs three photos since 2021, a corner within 38 m and a street of ours it can belong to: no entry only against a one-way (or on a yard's two-way lane), never on a two-way street. About two thirds of Mapillary's
  no entry points fail that. One-way streets with no photo of their end get theirs by the rule (227 + 229 of about 1 100, a guess). Turn bans, parking bans and what is written under a sign are not built.
- `ban-check.mjs` (npm test): no street the navigator may take has such a sign. A sign without room off the lanes is not built, and then nothing is forbidden there (`raceway.banNear`).
- Pole and plate are one mesh, the plate's material is no longer `transparent` (two draws) and sign cells are hidden beyond 420 m: one draw a cell, three before. Kesklinn on tier 0: 361 draws before and after, +0.07 % triangles.

## Speed limits and their signs (26 Dec 2026): scripts/limits, src/speed-limits.js, public/limits.bin
- Martin: the real limits of the city, shown as Waze shows them; obeying makes the insurance cheaper, breaking dearer; the signs as they really stand; achievements.
- **Sources, in this order**: the city's register (gis.tallinn.ee `OPINFO/Liikluspiirangud`, 4 104 stretches that are not 50), OSM's `maxspeed` (the summer number: the game is always summer), the law (yard 20,
  settlement 50, else 90; settlements from Maa- ja Ruumiamet). Over 50 in Tallinn counts only when the register knows it for that street (OSM's 70 on A. H. Tammsaare tee is out of date, photos show 50 and 60).
  Laagna tee's photos with 50 are winter signs. A service lane nobody gave a number has none.
- Order, also after build-roadsigns.py and build-bans.py (they drop types 6..24):
  ```
  python3 scripts/limits/fetch.py && python3 scripts/limits/build-limits.py      # -> public/limits.bin
  python3 scripts/limits/fetch-signs.py                                           # Mapillary, 15 min; a job row for the whole area in D1 `mly_jobs`, its id in .cache/sig/limits.key and city.key
  python3 scripts/limits/build-speedsigns.py && node scripts/limits-test.mjs      # -> types 6..24 of public/roadsigns.json
  ```
  **Mapillary does take `object_values`** (the worker's `v`): asking for the signs alone is some twenty times faster than for everything.
- Signs: 2 177 from photos, 71 from OSM's points, 7 424 by the rule (a driver comes from one number into another and no photo shows a sign: the place is a guess, the number is not). A photo's sign whose number is not the
  street's is left out (winter signs, road works, another street's). A zone's end is put up only where the same street goes on: Mapillary has one for every twenty ways in.
- The map's own speed signs (props 23..29, 361 guesses from OSM in the packs) are no longer drawn (roads.js).
- `SpeedLimits.find`: the nearest line that runs the car's way; a new number shows after 7 m on it, `SLACK` 4 s to brake, `TOL` 5 km/h free. Not in runs or the stunt park, no cost with the siren on.

## Fences, benches, bins, barriers (26 Dec 2026): src/fences.js, scripts/street/build-furniture.py
- Martin: one kind of fence is too few (add plank, wire, metal coloured, green), the furniture as it is in Tallinn, the barriers where they really stand, an achievement for each kind.
- **Fences**: sixteen looks (`STYLES`), one geometry of 16 triangles, one material, so one draw call a chunk (or pool block) for all of them; boards, wires and bars are drawn in the shader from the panel's metres.
  In a chunk's `d.b` a panel is `FENCE` (40) + look; the map's own 9 and 12 are turned into those by `furnish` (roads.js). The look rides in the instance's depth, scale z = 1 + look / 64 (props.js uses the same for
  benches and bins: one geometry holds four looks, the shader folds away the other three). A new look: a row at the END of `STYLES`, a letter in build-furniture.py.
- See-through by dropped pixels: alpha to coverage where the look target has samples (`samples`, set with the tier in main.js), a pixel grid where it has none.
- Which look: OSM's fence_type / material / height / colour where tagged (about 1 in 10), else by what is there (school: green panels, industry: security mesh, ball court: 3 m mesh, churchyard: iron bars), else by a hash of
  the plot (the cadastre) with weights read off 40 Mapillary photos. **The look of an untagged fence is a guess**, its place is not.
- **Order** (needs public/city, 2 minutes, 6 GB): the two Overpass queries below, the cadastre (https://s3.pilw.io/rp-kemit-kataster/ANDMED/Harju_maakond_KATASTER_SHP.zip unpacked in .cache/osm/kat), then build-streetkit.py,
  rannamae.py, build-furniture.py. **Run it after every map build**: public/furniture.json counts the chunk's panels and props in the map's order (another map: every fence falls back to one look).
  ```
  furn.json: [out:json][timeout:600][maxsize:1500000000][bbox:59.12,23.95,59.60,25.12];(node["barrier"];way["barrier"];node["amenity"~"^(bench|waste_basket|recycling|bicycle_parking|post_box|parcel_locker|drinking_water|vending_machine|clock)$"];way["amenity"~"^(bench|bicycle_parking)$"];node["leisure"="picnic_table"];node["emergency"="fire_hydrant"];node["man_made"~"^(street_cabinet|planter)$"];node["street_cabinet"];node["advertising"];node["highway"="milestone"];)->.f;(.f;.f>;);out body;way(bn.f)["highway"];(._;>;);out body;
  ctx.json:  (same head)(way["building"];way["landuse"];way["amenity"~"^(school|kindergarten|parking|grave_yard|hospital|university|college|prison|fuel)$"];way["leisure"~"^(park|pitch|garden|stadium|sports_centre|playground|dog_park)$"];way["power"~"substation|plant"];way["man_made"];way["railway"];way["aeroway"~"aerodrome|apron"];)->.f;(.f;.f>;);out body;
  ```
- **Barriers** (`lgate`): the old builder took the direction from the first way of the node, so about 1 in 5 arms stood along the drive or askew, and 46 stood where the real one is inside a garage. Now: across the two
  branches that run straightest through the node, as long as the game's street is wide, two arms from 7.6 m, none inside a house, under ground or at a railway (crossings.js has those). The orange box and white arm are
  Mapillary's. Which side the box stands on and which arm has a fork post are guesses.
- Benches and bins: gone from OSM or inside a house = left out, new ones added. Looks after the city's own survey (uuringud.tallinn.ee/file_download/827): brown park bench, backless, the old town's white one, concrete;
  dark box, washed concrete, wood, galvanised.
- `mob` (raceway.js `mobiles`): hydrants, parcel lockers (the firm's colour, no name), recycling containers, bike hoops, post boxes, cabinets, planters, picnic tables, cycle barriers. Merged into the piece's one mesh.
  Kind 5 is free: the poster columns are ads.js and solid.
- The light tiers draw a bench and a bin of 40 and 20 triangles that the look only tints (`lite5`, `lite6`), and the `mob` pieces within 200 m of the car (`raceway.mobR`; 420 m above).
- To look: `scripts/street/furniture-page.html` (vite; every look side by side), `python3 scripts/street/look-furniture.py OUT name:x,z,az,dist,height` (the game, free camera).
