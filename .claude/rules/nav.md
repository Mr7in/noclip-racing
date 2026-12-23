---
paths:
  - src/nav.js
  - src/nav-route.js
  - src/nav-worker.js
  - scripts/nav/**
  - public/nav/**
---

# Navigation: routes by the real traffic rules (19 Dec 2026, stage 1)

Martin (19 Dec 2026): a navigator that leads the player from start to goal (Polt first) on the right streets: never the oncoming
lane, one-way streets the right way, turns only where they are really allowed. Scope and stages: project doc
`claude/navigatsioon-skoop.md`. His decisions: real access bans are kept (the last stretch to the goal is allowed, as for a real
courier); leaving the route only routes again, it never costs Polt stars; the route shows only as a line on the minimap and the
big map plus one turn card at the top of the screen, **nothing is drawn on the streets**; **no voice guidance**, not later either.

## The graph: public/nav/graph.bin
- Built from **today's OSM**, not from the map's: the game's map is OSM of early December moved onto the base map, and its packs
  carry no topology or turn restrictions. `scripts/nav/game-match.mjs` then closes every edge the game has no street for (over
  30 % of it more than 6 m outside every game carriageway; oneway bits = 3). 19 Dec: 20 edges, 21.9 km, among them the stretch of
  Paldiski mnt by Mustamäe tee that OSM has redrawn about 25 m off since the map was built.
- Rebuild (and after every new map version, as for map2d and the circuits):
  ```
  Q='[out:xml][timeout:600][maxsize:1000000000];(way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street|service|road)$"](59.12,23.95,59.60,25.12);)->.w;(.w;.w>;);out body;rel["type"="restriction"](59.12,23.95,59.60,25.12);out body;'
  curl -s --data-urlencode "data=$Q" https://overpass.openstreetmap.fr/api/interpreter -o roads.osm     # 38 MB, 12 s
  python3 scripts/nav/build-graph.py roads.osm public/nav/graph.bin                                       # 2 s
  node scripts/fetch-city.mjs && node --max-old-space-size=6000 scripts/nav/game-match.mjs
  CITY=1 node --max-old-space-size=6000 scripts/nav/check.mjs 1000 && node scripts/nav/compare-osrm.mjs 50
  ```
  The overpass box covers scripts/area.json (E 500.5..561 km, N 6557..6604 km); widen it when the area grows. overpass.openstreetmap.fr
  has no attic data (`[date:...]` fails), so the graph cannot be pinned to the map's own OSM date.
- Kept: motorway .. living_street, `road`, and **named** service roads without a `service=*` kind (no parking aisles, driveways).
  access / vehicle / motor_vehicle / motorcar = no, private, agricultural, forestry, emergency: out. destination, delivery,
  customers: in, flagged; the router lets them cost 12 times their time, so a route enters one only at its start or end
  (vanalinn). Turn restrictions with one via node (no_*, only_*, `except=motorcar` skipped); the 20 via-way ones are not used.
- Format in the head of build-graph.py. 1.7 MB (1.0 MB gzipped); 22 629 nodes, 28 247 edges, 870 restrictions.

## The router: src/nav-route.js
- Arc = edge * 2 + dir. A* on arcs (the state is the arc, so a turn restriction is a rule between two arcs), time cost: OSM
  maxspeed or a class speed, +7 s a left turn and +3 s a right turn at a real junction, a destination-only street x12.
- No turning round except at a dead end; at the start a car on a two-way street may turn round where it stands for 25 s (the
  route then opens with a `uturn` mark). `snap()` weighs the car's heading, so a dual carriageway snaps to the car's own side.
- `network()`: the strongly connected arcs with the turn rules; snapping keeps to the main one (98.8 % of the street length), so a
  goal is never put on a cut-off stub.
- Output: `pts` (the line, game metres), `len`, `time`, `marks` (left / right / slight_ / sharp_ / straight on a new name / uturn /
  roundabout with `exit` number and the exit street's name / arrive, each with `at` metres along the route).
- 1 000 random routes over the whole area (average 23 km): slowest 117 ms in node. A courier trip is far less; stage 2 runs it
  in a worker so it never takes a frame.

## Checks
- `node scripts/nav/check.mjs 300` is in npm test: every arc the right way, every turn allowed (read from the restriction arrays
  directly, not through the router), no turning round mid-street, the line from start to goal, main network over 97 %.
- `CITY=1`: route points off the game's carriageways (19 Dec: 1 of 332 000 over 6 m) and one-way streets against the game's own
  (3 804 the same way, 5 the other: Raua by 1290, 166; Regati pst; three unnamed links by 2224, 1063 and 5307, -3570; OSM edits
  newer than the map, the graph follows today's OSM).
- `compare-osrm.mjs`: 50 courier-length trips in Tallinn against OSRM's public demo. 19 Dec: median difference 0.0 %, 47 of 50
  within 5 %. The three over: OSRM cuts through unnamed service lanes we leave out, or takes small residential streets where we
  keep to the main road at a similar time. None broke a rule.

## In the game: stages 2..4 (19 Dec 2026, evening)
- src/nav-worker.js loads the graph the first time a route is wanted and answers `route` and `nearest` (the place reached
  soonest by road among a few). src/nav.js `Nav` (main.js `nav`, `__game.nav`): one target at a time, **the mission first**
  (career.missionTarget: Polt's food place or customer, an onboarding step), else the player's pick (`nav.dest`). Never during a
  run (`game.run`): circuits, sprints, gymkhana and drift lead with their own gates and lines.
- Following: the car is projected onto the route (a window of 60 segments ahead); more than 28 m off it for 1.6 s, or driving
  against it for 2.5 s, routes again from where the car is and the way it faces (at most every 1.2 s). Leaving the route costs
  nothing (Martin). A picked destination is done within 22 m at a stop ("KOHAL").
- **A street record shows its own street** (navStreet in main.js: the chain ahead of the car in the way it is driven), not a route:
  a route could leave the street and end the record.
- Maps: `mini.route` / `big.route` get the line still ahead (map.js already drew a run's route: blue with flowing white dashes).
  The minimap's redraw key carries `nav.ver`. The big map shows a picked destination as a blue pin.
- The turn card #navcard (index.html, main.js navCard): the next manoeuvre's arrow (nav.js navIcon), metres to it, the street it
  goes onto (a nameless link takes the next name within 400 m), the way left. Yellow under 60 m. Desktop: top middle. Phone:
  right, under the minimap, beside the goal card (the top middle is the street sign and the minimap there), no words, the arrow
  says it. Two turns the same way within 35 m (a dual carriageway's gap, a block) read as one "Keera ümber".
- The minimap's mission arrow and the goal card give the distance **by road** when the navigator leads to that place.
- Big map panel #bm-nav (bottom right): "Vali kaardilt" (the next click sets the destination instead of a trip; a right click
  always does), "Lähim tankla" (laadija in an electric car), "Lähim pesula", "Lähim söögikoht" (six nearest in a line, the one
  soonest by road), "Tühista teekond". While a mission leads, a picked destination waits ("ootel").
- **Polt** (career.js startCourier): the order's time limit and pay go by the route's length. `ROAD_K` 1.45 (median road /
  straight of 300 courier trips) keeps the limit's difficulty on average: limit = road x LIMIT[0] / ROAD_K / LIMIT[1] + LIMIT[2].
  Pay is 0.90 EUR per km **of road**, so it is about 45 % more per order on average than before. Without a route in 2.5 s it falls
  back to the straight line x ROAD_K. Event `courier start` carries `road` or `line`.
- Events: `nav arrive|pick|nearest|clear`.

## Checks in the game
- `python3 scripts/nav/browser-check.py <folder>` (dev server on 5173): pictures of the card and the big map (1280 x 720,
  390 x 844 touch), then a robot: ten trips, the car put every 8 m along each route while the chunks load, asking the game whether
  the point is on a drawn carriageway (`roads.surface`) and whether every point across it reads wrong (`roads.laneAt`, the
  Boonusklass lane test; a two-way street whose drawn middle lies beside OSM's line reads right somewhere across it). 19 Dec:
  4 206 points, 0 off once the chunks had loaded (a first run had 6 at a trip's end before its chunk was in), 1 wrong (a single
  point in the Narva mnt junction at 2807, -670, where the test hits the crossing street). Slow in swiftshader: about 25 min.
- Hand list (node, routes through named places): Toompea (Toompuiestee > Wismari > Toompea > Lossi plats), Falgi tee one way,
  Smuuli / Laagna, Haabersti ring, Kristiine, Tartu mnt's median gap as one turn round. Read as a driver would: they hold.
- Not done: driving a route by hand; the card on a real phone.

## The nearest street: op `street` (23 Dec 2026)
- `nav.nearestStreet( x, z )` -> { x, z, yaw, d } on the right-hand lane. A trip from the big map (`mapTrip`) lands there: it used to put the car inside a house. The spawn search also skips spots under a roof.
