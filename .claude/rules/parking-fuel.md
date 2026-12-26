---
paths:
  - "src/fuel.js"
  - "src/fuel-kit.js"
  - "src/fuel-kristiine.js"
  - "src/fuel-stations.js"
  - "src/fuel-prices.js"
  - "worker/fuel.js"
  - "src/fuel-data.json"
  - "scripts/ground/fuel.py"
  - "scripts/ground/fuel_fix.py"
  - "src/parked.js"
  - "src/bay-rows.js"
  - "scripts/models/parked/**"
  - "src/nopark.js"
  - "scripts/nopark-test.mjs"
  - "src/citycars.js"
  - "src/citycars-data.json"
  - "scripts/parking/**"
  - "public/park/**"
---

# Car parks, city cars, fuel stations

## Car parks and fuel stations (5 Dec 2026)
- Parking is planned for the whole map like the road paint: `python3 scripts/parking/osm.py Tallinn.osm.gz osm.pkl`, then
  `OF=<10 cm sheets> python3 scripts/parking/plan-parking.py osm.pkl` (45 min; 291 photo sheets, the list comes from the lots)
  writes public/park/k_<Ekm>_<Nkm>.json + index.json (250 packs, 0.7 MB, 93 500 stalls). A row is 8 numbers (start, pitch vector,
  depth vector, count, flags), so every line is straight and evenly spaced. Three sources, best first: (1) stalls OSM maps one
  by one (amenity=parking_space, 33 000) put into rows by least squares; (2) every other lot: the photo unrolled along each
  service way inside it (strip.py), car edges and paint give slant, pitch, phase and where stalls are; (3) lots with no aisle:
  the same along the lot's long axis. Slant: herringbone leans the same way on both sides of an aisle, tree shadows lean
  opposite ways, so a slant needs both sides to agree (or one very sure side). Stalls from the photo must lie in their lot,
  off buildings and off every road; mapped stalls inside a building (car park floors) are dropped.
  `DEBUG=out.jpg ... plan-parking.py osm.pkl x0 z0 x1 z1` draws the plan of a box over the photo; `REFILTER=1` runs the published
  packs through the tidying again without the photos.
- Game: src/paint.js `parkFor` / `parkRows`; roads.js draws the lines of painted rows (flag 1) and the shared line of two rows
  back to back (flag 4); parked.js fills the stalls (row fill from the photo, cap 110 a chunk on desktop) and, with a plan,
  lays no rows of its own (kerbside bays without planned stalls keep the old row). Only lots OSM maps as amenity=parking have stalls: courtyards without one stay empty.
- The game's own cars among the parked ones: src/citycars.js. Street cars about one parked car in 45 (`COMMON` weights), put up
  only within 130 m, five at a time (two on phones). They are light parked copies, not the full car: public/models/lod/<id>.glb
  from `npm run cars:lod` (scripts/models/build-lod.mjs: one piece, 12 000 to 30 000 triangles, 5 to 17 draw calls, colours in the
  vertices; car.js `carLod` / `buildStill`). Run it again for a car whenever its model in public/models changes, and add a new
  street car to IDS there, `LOD_CARS` in car.js and `COMMON`.
- Never build a full car while driving without `{ still: true }` (buildCar's third argument: no lamp glows). The glows cast about
  150 rays at the model; before 5 Dec 2026 that was 0.2 to 0.9 s a car and froze the picture each time a city car appeared.
  Now the model gets a bounds tree and the answers are kept per car id (`SURF`), so the player's car and the garage are fast too. The race and rally cars stand in ONE stall each
  (src/citycars-data.json from `python3 scripts/parking/heroes.py`: the stall nearest to a hand-picked place; run it again
  after every new parking plan, the game finds the stall by its rounded centre).
- Fuel stations: scripts/ground/fuel.py gives every roof its own rectangle (`c`, `u`, `l`, `w`; the old code took the longest
  span of the outline, the diagonal), `lane` (0: islands in line along a roof under 11 m wide or where the mapped driveways run
  along it; 1: islands side by side, cars drive across) and `t`, the price pylon (towards the nearest street, clear of roads,
  roofs and car parks, one a station). src/fuel.js: brand fascia, lamps in the underside, islands with rounded ends, guard
  hoops, a pillar and two pumps (public/models/pump.glb, `node scripts/models/build-pump.mjs <raw>`, needs
  `npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp`).
  Brand colours were checked on the chains' own sites: Olerex yellow with a red band, Terminal teal, Jetoil red, Krooning
  green with a yellow band, Eesti Gaas / Elenger blue, Premium 7 red. Names are plain lettering, never the chains' logos.
- Tunnel mouths (roads.js, "tunnel mouths: where the ground would hang into the tunnel"): the ground is cut out of the tunnel box
  where the lowest ground within one 5 m grid step (not only the ground right there) is under the ceiling; the mesh slopes
  between a point in the cutting and one on the surface and used to hang into the tube as green and grey shards.
  Looking into a mouth you see the ceiling coming down: the tunnel drops at 7 % from its mouths.
- scripts/bridges/view.py: `PRE="<js using g>"` runs before the picture (e.g. `g.roads.group.visible=false`; the streets are a
  child of `g.world.group`). For a mouth: target the `tm` point, azimuth against its direction, `dy` about -4.5 when the
  camera should stand on the cutting's floor.

## Fuel stations as a game (5 Dec 2026)
- src/fuel-stations.js: `STATIONS` (97 since the Kristiine roof was found: the roofs of fuel-data.json within 90 m with the same chain are one station; key = 64 m
  grid cell x 16 + chain number, stable across rebuilds of the roof list), `CHAIN_TOTAL`, `stationAt( x, z )` (under a roof).
- modes.js: standing still (3 km/h or less) under a roof for 1.2 s, outside a race, is a fill (`refuel`): a new station goes into
  `found.fuel` (store `fuel1`, synced like views and tokens: /api/found takes and returns `fuel`, table `found` kind 'fuel') and
  gives XP.fuel 75, a whole chain 300 more, all stations 1 000; a later fill 10 (once in ten minutes a station). Every fill
  starts the full-tank boost (xp.js `boost()`, XP.boost: all XP x 1.25 for 300 s, this session only, shown on the XP chip).
  The boost was first built without a tank; Martin asked for the tank the same night (below).
- The tank (modes.js `tank` 0..1, store `tank`, constants TANK_M / TANK_LOW): free roam burns it with the distance driven,
  x ( 0.55 + 0.9 x throttle ), a full tank is 38 km at that factor 1 (about 35 km of normal driving). Races (`run`), the air and
  standing still burn nothing. At 15 % a pop-up names the nearest station; at 0 `game.empty`: main.js readInput caps the throttle
  (0.45 up to 30 km/h, none above), so the car creeps on its reserve and can always reach a station; it never stops dead.
  A fill sets the tank to 1. Gauge: #fuelchip under the XP chip (main.js interval, 300 ms): when low it turns yellow and shows
  the distance to the nearest station and an arrow turned towards it (`nearestStation`). No red: red is brand only.
- Shown: yellow / grey squares on the minimap (420 m) and the big map (map.js `fuel`), the row "Tanklad" in Sõida > Avastused
  (index 2, the TLN badges moved to 3: hub.js openEvent), a tile on the career page, the profile line. Event `fuel` (chain, count).
- Roofs OSM does not call roofs (5 Dec): fuel.py also takes an `amenity=fuel` area of 60..700 m2 that is nearly its own rectangle,
  no building, with no mapped roof on it (the Circle K at Kristiine keskus, the game's start, was missing for that reason). Not
  when its name says CNG / LNG / gaas (those stand in the open) or when it takes in most of a building (the shop drawn into the
  outline). `PYLON` in fuel.py sets a price pylon by hand (Kristiine: on the lawn towards Endla).
- fuel.js also draws: the forecourt as cast concrete bays under the roof and 1.6 m beyond (`slab`, laid on the ground point by
  point), the pump number on every pillar, and the shop's front (`shopFront`): rays from under the roof find the wall of the
  building that really stands along one side (6 m or more of straight wall within 8 m), then glazing with the lit shop behind it,
  a plinth and the chain's fascia with its name. It runs when the car is within 160 m, up to 12 tries while the buildings load.

## The Circle K at Kristiine and the station review (5 Dec 2026)
- The station at the game's start is built by hand: src/fuel-kristiine.js (`buildKristiine`, called from Fuel.build for the roof within
  30 m of `KRISTIINE`). Measured from the 10 cm orthophoto, the lidar height model (kaart.maaamet.ee WMS layer `nDSM`: roof 6..7 m,
  shop 4 m) and Street View from the way in off Endla: red fascia with a white line and an orange band, orange corner blocks, a low
  ribbed hip roof, round columns, two pump rows across the roof (cars drive through west to east), the shop front under the roof,
  the car wash portal ("AUTOPESU") in the east wing, the price pylon on the lawn corner. Lettering is plain type, not the logo.
- The shop is not the map's building any more: `CUT` (a box in the passage format) is added to `manifest.passages` in world.js, so
  the map's block and its photo walls are cut away (photo walls are drawn 0.45 m towards the eye: they would show through any
  cladding laid over them) and the model's own walls are the collision. After a new map check the frame constants
  (`WALL_A`, `WEST_C`, `EAST_C`, `BACK_A`) against the building's walls.
- 18 Dec 2026: the car wash in the east wing is a drive-through (`WASH_C`, `WASH_W`, `WASH_H`; the front and back walls are open
  there, see .claude/rules/carwash.md). The red portal is a head and two legs round the open door, not a slab with a door picture.
- Sheet colours carry a little emissive: plain red under the noon sun and the tone curve came out maroon.
- Review of all 102 roofs over the photo: scripts/ground/fuel_fix.py holds the hand corrections and fuel.py applies them
  (`OPEN`: pumps under the sky, no roof drawn, `open` in fuel-data.json; `OUTLINE`: a roof redrawn where the map's outline took
  in the shop; `kc` keeps the station's key where it was). Run it alone to patch the published list.
- Pictures of a station: scripts/bridges/view.py PREFIX "x,z,dist,az,el,dy" (az 0 = camera south of the point).

## Every station to the Kristiine standard, which way cars drive, unmanned stations (5 Dec 2026, evening)
- Why Martin still saw "the old photo station" after the Kristiine build: the city's photo model (the facade packs in R2) draws every
  fuel station roof as a solid block, photo walls from the ground to the roof's edge, 0.45 m towards the eye, so it hid whatever the
  game built. The local test server has no /api/r2, so the pictures never showed it. `ROOF_CUTS` (src/fuel-stations.js: every roof's
  rectangle, a metre wider) is passed to `world.passageCut( mesh, more )` in facades.js and those walls are cut away.
- Test with the real facades: `npx vite --config vite.proxy.config.mjs --port 5173` (a local, untracked config that proxies /api to
  https://tallinn.racing: `export default { base: './', server: { proxy: { '/api': { target: 'https://tallinn.racing', changeOrigin: true } } } }`).
  Do that for anything that stands on or against a building.
- src/fuel-kit.js builds every station but Kristiine: `STYLES` per chain (fascia, line, band, lettering, columns round or square,
  corner blocks, hoops, bins, pylon colours and fuels), read off photos of the chains' Estonian stations: Circle K red / white line /
  orange band; Neste blue with a green band and green columns; Alexela light blue, blue columns, slim blue pylon; Olerex yellow with
  a red line, black letters, yellow columns; Terminal teal; Krooning green with a yellow corner; Premium 7 green over a red band;
  Jetoil red. The roof keeps the map's outline (fascia strips follow it, corners mitred), a ribbed sheet on top, trays and lamps
  under it. `islandsOf( len, wid, lane )` lays the islands; what stands on one goes by its length (short: column + pump; middle:
  column between two pumps; long: two columns, two pumps, pay terminal, bins). Pumps lie along their island, faces to the lanes.
- `lane` (fuel.py) was wrong on about half the roofs: the old rule laid islands in line under every roof narrower than 11 m, but
  the commonest roof is long and narrow with the cars passing under its short span. Now, best evidence first: a mapped driveway
  crossing the roof; which axis is open at both ends (buildings and lawn, the lawn read off a 10 cm orthophoto fetched per roof into
  CITY_CACHE/fuel-ortho); driveways beside the roof; the roof's shape. Roofs of one station follow the one with the best evidence.
  Check sheets (outline, islands, driving line over the photo) are worth drawing again after any change to these rules.
- `auto` (fuel.py): unmanned when the map says so (name with "automaat", shop=no) or nothing tells of a shop (no food / toilets /
  shop tag and no building of 35..6000 m2 within 16 m); Neste counts as unmanned unless the map tells of a shop. An unmanned station
  gets no shop front (whatever building stands beside it), a pay terminal on every island and "24 H AUTOMAAT" on its pylon.
- fuel_fix.py `OUTLINE` entries carry their own `lane` (the planner judged the map's wrong outline).
- `window.__fuel` is the Fuel instance (test tools). A station builds a moment after the car arrives: the first picture of a fresh
  page can miss it.

## Stations the map has no roof for (5 Dec 2026, night)
- Martin: "the Circle K at Mustamäe tee and Tammsaare is missing". Cause: fuel.py only knew roofs OSM maps as building=roof (or a
  small fuel area). Where OSM draws the station as ONE building (shop + roof, e.g. way 26919091) or as a point, there was no station.
- scripts/ground/fuel_fix.py `ROOFS`: 19 roofs read by hand off the 10 cm photo with the map's outline over it ([ chain, outline ];
  9 Circle K incl. Tammsaare, Laagna, Nõmme, Peetri; 3 Alexela; 5 Olerex; Krooning Saue; Terminal Oil Jüri). fuel.py takes them in
  before planning (lane, auto, pylon as for every roof) and fuel_fix marks them `cut`. Now 121 roofs, 116 stations (old keys kept).
- `STATION_CUTS` (fuel-stations.js) are added to the map's passages in world.js: the map's building is cut away under such a roof.
  The tenth number of a box marks an open cut (passages.js `passageCaps`): no ceiling, and a wall on each side of the box where
  the building goes on (the shop), as high as what was removed. shopFront then finds that wall as usual.
- Still without a station (roof not sure from the photo, or mapped as a point only): Olerex Kivila, Punane, Betooni and
  three more Olerex points, Alexela x 2 points, Jetoil Pilvetee, Neste (7257, 2175), Paljassaare, Terminal Oil Maardu.
  To add one: its outline into ROOFS, `python3 scripts/ground/fuel.py $CITY_CACHE`, a picture with the proxy server.
- Olerex Tondi (Pärnu mnt, -63, 2453; Martin's mark mxn6hj82, 15 Dec 2026): roof read off the 2023 photo (yellow rim, 30.8 x 12.2 m,
  shop on its north-west end), pylon on the yellow box at the corner (-35.5, 2444). Without the OSM cache the item was appended to
  src/fuel-data.json by hand (fuel_fix.rect + apply); ROOFS has it too, so the next fuel.py run makes the same station.

## Ülemiste keskus car park as on the photo (16 Dec 2026)
- Martin: the car meet's cars there made the picture stutter and drop resolution. The Thursday car meet's 48 cars (src/carmeet.js)
  are gone; the lot has the city's everyday parked cars (parked.js, no `skip` any more). The meet itself (double XP on Thursday
  evenings, career.js) is unchanged.
- src/ulemiste-lot.js + src/ulemiste-lot-data.json, measured off the 10 cm orthophoto (kaart.maaamet.ee WMS `EESTIFOTO`,
  E = x + 542000, N = 6589000 - z): kerbed islands at the ends of every block (grass, shrubs, half-round ends where the photo has
  arches), 6 trolley shelters (glass on three sides, open to the aisle, nested wire trolleys, solid through `treesNear` posts),
  the zebra across the lot towards the entrance and the ones across the blocks, two black and yellow rubber speed bumps across the
  north half. Hooks `world.ground`: islands a kerb high (0.15 m), bumps 5 cm, so the wheels feel them. What is laid on the lot
  starts `LIFT` (7.5 cm) over the physics ground: the car park's asphalt is drawn that high (roads.js), at 0 the bumps were buried.
- `python3 scripts/parking/ulemiste.py` takes the stalls under islands, shelters and zebras out of public/park (rows split, lines
  stay straight; 54 stalls on 16 Dec). Run it again after every plan-parking.py run.

## Places no parked car may stand: src/nopark.js (19 Dec 2026)
- Martin: at the Circle K at Tammsaare / Sõpruse one car stood right before the car wash's way out and one in the way in from
  Sõpruse pst. Both were traced cars (public/paint `c`): whatever stood or drove there on the photo's day, so a way in can hold one.
- `noPark` (with the bus depot's `bussiparkKeepOut`, it is `roads.parked.keepOut`): free ground before every wash, along its
  lanes: 10 m at a drive-through (the wash lets the car go 5.2 m outside), 6 m at a self-service, 1 m round a hand wash. On
  19 Dec that takes 6 traced cars and 20 stalls of the whole map.
- One car in the way somewhere else: its middle into `HAND` ([ x, z, radius ]) in nopark.js, never edit public/paint by hand.
  `node scripts/nopark-test.mjs` (in npm test) names both of Martin's cars and checks the stalls beside the washes stay.

## Stations in the west (19 Dec 2026, night)
- fuel.py reads another extract with OSM_FILE=<plain XML> and writes FUEL_OUT=<file>; scripts/ground/merge-fuel.py adds the roofs whose
  middle lies outside the old area (scripts/area-2026-12-05.json), so the old stations keep their keys. 13 roofs added: Alexela x 7
  (Keila, Harku, Saue, Paldiski), Neste x 2, Circle K Keila, Olerex Keila, Krooning (Laitse road). fuel_fix.py ROOFS has the four
  read by hand: Circle K and Olerex Keila, Neste Keila's truck island (10 cm sheets), Alexela Paldiski (no 10 cm sheet there: the 25 cm
  TMS tiles, foto@LEST level 14). Jetoil Keila (a diesel pump unit, no roof) and Krooning by Harku (a tank container in a yard) were left out at first.
- 20 Dec 2026 (Martin: add them too): fuel_fix.py `POINTS` = [ chain, forecourt outline ] read off the 25 cm photo; apply() adds each as
  an open, unmanned station (`open`, `auto`, no pylon) unless a roof lies within 20 m. 137 roofs now. Alexela
  (-11425, 1752) was added the same day the same way (138 roofs); the two unnamed fuel areas south of Keila (-32426, 23449; -30253, 20939) and Alexela (-24680, 35166) lie outside the play area.

## Consumption: the gauge on the dial, calm against flat out (25 Dec 2026)
- Martin: a gauge of what the engine drinks right now on the tacho; calm driving normal, flat out high and the tank empties faster; achievements for both.
- src/fuel-use.js (pure): `perHour` = friction with the revs + torque curve x revs x throttle (^1.3, dearer at high revs, x nitro); foot off in gear = 0.0. `FuelUse`
  smooths it for the needle (`now`, L/100 km, L/h under 5 km/h) and for the tank (`burn`). Electric cars: kWh, 2.2 kWh reads as a litre, braking below zero.
- The tank (replaces x ( 0.55 + 0.9 x throttle ) above): metres x `burnK( burn )` / TANK_M. Measured on the real handling model with autopilots: steady 50 km/h 8..12
  L/100 and 45..60 km a tank, full throttle and hard brakes 45..70 L/100 and some 15 km. Races, the air and standing still still burn nothing.
- Drawn by main.js `drawUse` (round dial: arc and number on the left) and in the strip where the rev number stood. Zones ECO 12, THIRSTY 22.
- `node scripts/fuel-use-test.mjs` (in npm test). Achievements 206..211.

## Real prices on the price boards (25 Dec 2026)
- worker/fuel.js reads https://xydata.ee/kutus/ once a day (the cron; one request, own User-Agent): average posted prices of Circle K, Neste,
  Alexela, Olerex. Table `fuel_prices` (migrations/0024, one row), GET /api/fuel -> { day, p, at }, an hour at the edge. A page that reads oddly
  changes nothing (`parsePrices` answers null); a missed day is caught up by the next request, one try in six hours.
- src/fuel-prices.js: `priceOf( chain, fuel )` for the boards (fuel-kit.js, fuel-kristiine.js), `pricesReady()` before the first station is
  built (a board is painted once; 3 s at the most, then the built-in prices of 25 Dec 2026). Small chains show the mean of the big four, CNG is fixed.
- Do not read kütusehind.ee or kyts.ee (terms forbid robots), fuelest.ee (its data answers 401 to others) or tanklad.ee (API closed in robots.txt, old prices).
- Test: `node scripts/fuel-prices-test.mjs [saved page]` (in npm test).

## Fifty parked cars of our own, always between the lines (26 Dec 2026)
- Martin: the parked cars looked broken up close; about fifty low-poly cars like those most common in Estonia, everywhere, always parked by the lines.
- What was wrong: twelve Sketchfab models of up to 100 000 triangles squeezed to 16 000 (near) and 2 000 (far): holes in the bodies, melted wheels. Never squeeze a big model that far; draw a small one.
- `scripts/models/parked/`: cars.mjs (the list: kind, age, size, share; the shares are an estimate, not register data), shape.mjs (one builder: side, ends, decks, cabin, wheels laid out as
  cells that share corners), build.mjs -> public/models/parked.glb (50 cars, 2 300 / 1 100 triangles, 1.0 MB). They are OUR OWN designs: no maker's car copied, no badge, no model name. Keep it so.
  Build: a folder with `npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer`, there `node <repo>/scripts/models/parked/build.mjs`.
- COLOR_0.a is the kind of a face: 1 paint, 0.5 glass, 0.25 lamp or chrome, 0 matt (`paintMaterial`; concert.js reads paint as > 0.75).
- A car stands only in a stall of `c.park` that is painted (flag 1): in the middle, within half a degree, a model that fits (`fits`), on a slope leaning with it; along a kerb with the kerb on its right.
  Gone: the 7 527 cars traced off the photo (public/paint `c`, now read by nobody but nopark-test), the rows without lines, cars in bays without lines.
- src/bay-rows.js: street-side bays (area type 3) the plan has no stalls in get stalls with lines, in the plan's own format, added to `c.park` in roads.js just before the lines are drawn; no stall where a lane runs.
  `node scripts/bay-rows-test.mjs` (in npm test).
- Checking pictures: aim within 150 m of the teleport, chunks further out are plain streets without paint and look as if the lines were missing.
